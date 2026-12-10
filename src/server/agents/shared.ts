import { z } from "zod";
import { db } from "@/lib/db";
import type { Product } from "@/generated/prisma/client";
import type { Evidence } from "@/server/research/evidence";
import type { AgentContext } from "@/server/agents/types";
import { TaskError } from "@/server/errors";

/** Common input accepted by every product-centred agent. */
export const ProductTargetSchema = z.object({
  productIds: z.array(z.string()).max(10).default([]),
  /** Free-text product when no product row exists yet (creates one, method user_input) */
  subject: z.string().trim().max(200).optional(),
  urls: z.array(z.string().trim().max(2000)).max(10).default([]),
  /** When product ids are not given: how many of the best upstream products to take */
  topN: z.number().int().min(1).max(5).default(2),
});
export type ProductTarget = z.infer<typeof ProductTargetSchema>;

export const LevelSchema = z.enum(["low", "medium", "high", "unknown"]);
export const BasisSchema = z.enum(["fact", "estimate", "hypothesis"]);

export function parseJsonArray(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const v: unknown = JSON.parse(value);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Collects product ids produced by upstream tasks (product hunter, analyst…). */
function upstreamProductIds(ctx: AgentContext): string[] {
  const ids: string[] = [];
  for (const d of ctx.deps) {
    const r = d.result as { productIds?: unknown } | null;
    if (r && Array.isArray(r.productIds)) ids.push(...r.productIds.filter((x): x is string => typeof x === "string"));
  }
  return [...new Set(ids)];
}

/** Resolve which products an agent works on: explicit ids → subject → best upstream products. */
export async function resolveProducts(ctx: AgentContext, input: ProductTarget): Promise<Product[]> {
  if (input.productIds.length > 0) {
    const rows = await db.product.findMany({ where: { id: { in: input.productIds } } });
    if (rows.length === 0) throw new TaskError("Указанные товары не найдены в базе", { retryable: false });
    return rows;
  }
  if (input.subject) {
    const existing = await db.product.findFirst({ where: { name: input.subject } });
    if (existing) return [existing];
    const created = await db.product.create({
      data: {
        name: input.subject,
        description: "Добавлен пользователем вручную; данные ещё не исследованы.",
        taskId: ctx.taskId,
      },
    });
    await ctx.log(`Создан товар из пользовательского ввода: ${created.name}`);
    return [created];
  }
  const upstream = upstreamProductIds(ctx);
  if (upstream.length === 0) {
    throw new TaskError("Нет товаров для анализа: предыдущие агенты не нашли кандидатов, и товар не указан", {
      retryable: false,
      code: "NO_PRODUCTS",
      hint: "Укажите товар вручную или попросите Mira поискать по другому запросу или ссылке.",
    });
  }
  const rows = await db.product.findMany({
    where: { id: { in: upstream }, status: { not: "rejected" } },
    orderBy: [{ score: "desc" }, { createdAt: "asc" }],
    take: input.topN,
  });
  return rows;
}

/** Maps model references like "S2" to evidence, dropping unknown refs. */
export function refsToEvidence(refs: string[] | undefined, evidence: Evidence[]): Evidence[] {
  const byRef = new Map(evidence.map((e) => [e.ref.toUpperCase(), e]));
  return [...new Set((refs ?? []).map((r) => r.replace(/[[\]\s]/g, "").toUpperCase()))]
    .map((r) => byRef.get(r))
    .filter((e): e is Evidence => Boolean(e));
}

/** A claim marked "fact" without a valid source is downgraded to a hypothesis. */
export function honestBasis(basis: z.infer<typeof BasisSchema>, validRefs: number): z.infer<typeof BasisSchema> {
  if (validRefs === 0) return "hypothesis";
  return basis;
}

export function confidenceFor(kind: z.infer<typeof BasisSchema>): string {
  return kind === "fact" ? "verified" : kind === "estimate" ? "estimated" : "unknown";
}

/** USD price from evidence (structured data only). */
export function usdPrice(e: Evidence | undefined): number | null {
  if (!e || e.price === null) return null;
  if (e.currency && e.currency.toUpperCase() !== "USD") return null;
  return e.price;
}

export function productContext(p: Product): string {
  return [
    `Товар: ${p.name}`,
    p.description && `Описание: ${p.description}`,
    p.problem && `Проблема: ${p.problem}`,
    p.audience && `Аудитория: ${p.audience}`,
    p.retailPrice !== null && `Розничная цена (из источника): $${p.retailPrice}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export async function saveFact(args: {
  statement: string;
  kind: z.infer<typeof BasisSchema>;
  topic: string;
  sourceId?: string | null;
  productId?: string | null;
  taskId: string;
}) {
  await db.fact.create({
    data: {
      statement: args.statement.slice(0, 1000),
      kind: args.kind,
      confidence: confidenceFor(args.kind),
      topic: args.topic,
      sourceId: args.sourceId ?? null,
      productId: args.productId ?? null,
      taskId: args.taskId,
    },
  });
}
