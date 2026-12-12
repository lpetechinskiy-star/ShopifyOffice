"use server";

import "@/lib/zod-ru";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { isAgentId } from "@/lib/agents/registry";
import { PRODUCT_STATUSES } from "@/lib/domain/product";
import { launchAgentTask } from "@/server/agents/launch";
import { ApprovalError, decideApproval, requestApproval } from "@/server/approvals/service";
import { DuplicateTaskError, cancelTask, retryTask } from "@/server/queue/queue";

export interface ActionResult {
  ok: boolean;
  message: string;
  id?: string;
}

function fail(err: unknown, fallback: string): ActionResult {
  if (err instanceof DuplicateTaskError) return { ok: false, message: err.message, id: err.existingId };
  if (err instanceof ApprovalError) return { ok: false, message: err.message };
  if (err instanceof z.ZodError) return { ok: false, message: err.issues[0]?.message ?? fallback };
  if (err instanceof Error && !/prisma|sqlite/i.test(err.message)) return { ok: false, message: err.message };
  console.error(`[actions] ${fallback}`, err);
  return { ok: false, message: fallback };
}

export async function cancelTaskAction(id: string): Promise<ActionResult> {
  try {
    const t = await cancelTask(id);
    refresh();
    return { ok: true, message: t.status === "running" ? "Остановка запрошена — worker прервёт задачу" : "Задача отменена" };
  } catch (err) {
    return fail(err, "Не удалось отменить задачу");
  }
}

export async function retryTaskAction(id: string): Promise<ActionResult> {
  try {
    await retryTask(id);
    refresh();
    return { ok: true, message: "Задача снова в очереди" };
  } catch (err) {
    return fail(err, "Не удалось повторить задачу");
  }
}

const urlList = z
  .string()
  .default("")
  .transform((v) => v.split(/\s+/).map((u) => u.trim()).filter(Boolean))
  .pipe(z.array(z.url({ protocol: /^https?$/, error: "Ссылки должны начинаться с https://" })).max(10, "Не больше 10 ссылок"));

const LaunchForm = z.object({
  agentId: z.string().refine(isAgentId, "Неизвестный агент"),
  text: z.string().trim().max(200, "Не длиннее 200 символов").default(""),
  urls: urlList,
  productIds: z.string().default("").transform((v) => v.split(",").map((x) => x.trim()).filter(Boolean)),
  storeUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "Некорректный адрес магазина" })]).default(""),
});

/** Queues one agent task from a form (agent page, product page, module pages). */
export async function launchAgentAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const f = LaunchForm.parse(Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)])));
    if (!isAgentId(f.agentId)) throw new Error("Неизвестный агент");
    const task = await launchAgentTask(f.agentId, { text: f.text, urls: f.urls, productIds: f.productIds, storeUrl: f.storeUrl || undefined });
    refresh();
    return { ok: true, message: "Задача поставлена в очередь", id: task.id };
  } catch (err) {
    return fail(err, "Не удалось создать задачу");
  }
}

const REFRESHABLE = ["market-analyst", "supplier-manager", "profit-analyst"] as const;

/** «Обновить» next to stale data: re-runs the agent that collected it, for one product. */
export async function refreshProductDataAction(productId: string, agentId: string): Promise<ActionResult> {
  try {
    if (!(REFRESHABLE as readonly string[]).includes(agentId) || !isAgentId(agentId)) throw new Error("Неизвестный агент");
    const product = await db.product.findUnique({ where: { id: productId }, select: { id: true } });
    if (!product) return { ok: false, message: "Товар не найден" };
    const task = await launchAgentTask(agentId, { text: "", urls: [], productIds: [product.id] });
    refresh();
    return { ok: true, message: "Обновление поставлено в очередь", id: task.id };
  } catch (err) {
    return fail(err, "Не удалось поставить обновление в очередь");
  }
}

export async function decideApprovalAction(id: string, decision: "approve" | "reject", hash: string): Promise<ActionResult> {
  try {
    const a = await decideApproval(id, decision, hash);
    refresh();
    return { ok: true, message: a.outcome ?? (decision === "approve" ? "Одобрено" : "Отклонено") };
  } catch (err) {
    refresh();
    return fail(err, "Не удалось сохранить решение");
  }
}

export async function setProductStatusAction(id: string, status: string): Promise<ActionResult> {
  try {
    const s = z.enum(PRODUCT_STATUSES).parse(status);
    await db.product.update({ where: { id }, data: { status: s } });
    refresh();
    return { ok: true, message: "Статус обновлён" };
  } catch (err) {
    return fail(err, "Не удалось обновить статус");
  }
}

/**
 * Sends a prepared product-page draft to the Approval Center as a
 * "shopify_change". Shopify is not connected, so approving it only records
 * the decision; the user applies the text in the Shopify admin by hand.
 */
export async function proposeStoreChangeAction(reportId: string): Promise<ActionResult> {
  try {
    const report = await db.report.findUnique({ where: { id: reportId } });
    if (!report || report.kind !== "store") return { ok: false, message: "Материалы магазина не найдены" };
    if (!report.taskId) return { ok: false, message: "У отчёта нет исходной задачи" };
    const existing = await db.approval.findFirst({ where: { status: "pending", actionType: "shopify_change", title: { endsWith: report.title } } });
    if (existing) return { ok: false, message: "Этот черновик уже ждёт вашего решения", id: existing.taskId ?? undefined };
    const data = z
      .object({
        productTitle: z.string(),
        shortDescription: z.string(),
        bullets: z.array(z.string()),
        faq: z.array(z.object({ q: z.string(), a: z.string() })),
      })
      .parse(JSON.parse(report.data));
    const task = await db.task.findUnique({ where: { id: report.taskId }, select: { parentId: true } });
    const { approval } = await requestApproval({
      agentId: "store-manager",
      sourceTaskId: report.taskId,
      parentId: task?.parentId ?? null,
      actionType: "shopify_change",
      title: `Изменение магазина: ${report.title}`,
      reason: "Вы попросили отправить подготовленный текст карточки товара на подтверждение перед публикацией.",
      payload: { productId: report.productId, title: data.productTitle, description: data.shortDescription, bullets: data.bullets, faq: data.faq },
      consequences: "Shopify не подключён: одобрение только фиксирует решение. Текст нужно вручную вставить в админке Shopify — приложение ничего не публикует.",
    });
    refresh();
    return { ok: true, message: "Отправлено вам на решение", id: approval.id };
  } catch (err) {
    return fail(err, "Не удалось создать запрос на подтверждение");
  }
}
