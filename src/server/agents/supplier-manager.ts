import { z } from "zod";
import { db } from "@/lib/db";
import { collectEvidence, evidenceForPrompt, type Evidence } from "@/server/research/evidence";
import { searchConfigured } from "@/server/research/search";
import { requestApproval } from "@/server/approvals/service";
import { LevelSchema, ProductTargetSchema, productContext, refsToEvidence, resolveProducts, saveFact, usdPrice } from "@/server/agents/shared";
import type { AgentContext, TaskRunner } from "@/server/agents/types";
import { attachCandidates } from "@/server/images/store";
import { isAbortError } from "@/server/errors";
import { englishName } from "@/server/images/find";
import { platformOf } from "@/server/research/prices";
import { sourceSuppliers } from "@/server/research/suppliers";

export const Output = z.object({
  suppliers: z
    .array(
      z.object({
        name: z.string().max(120),
        ref: z.string().nullable(),
        shippingOptions: z.array(z.string().max(120)).max(5),
        shippingDaysMin: z.number().int().min(0).max(120).nullable(),
        shippingDaysMax: z.number().int().min(0).max(180).nullable(),
        moq: z.number().int().min(1).max(100000).nullable(),
        reviewsSummary: z.string().max(400).nullable(),
        verifiedFacts: z.array(z.object({ statement: z.string().max(300), ref: z.string() })).max(6),
        unverifiedClaims: z.array(z.string().max(300)).max(6),
        risks: z.array(z.string().max(300)).max(6),
        reliability: LevelSchema,
      }),
    )
    .max(6),
  questions: z.array(z.string().max(300)).min(3).max(10),
  email: z.object({ subject: z.string().max(150), body: z.string().max(3000) }),
});

/** Supplier pages often carry the clearest product photo: keep up to 3. */
async function addSupplierPictures(productId: string, evidence: Evidence[], ctx: AgentContext) {
  try {
    await attachCandidates(
      productId,
      evidence.flatMap((e) => e.images),
      { want: 3, signal: ctx.signal, log: (m) => ctx.log(m) },
    );
  } catch (err) {
    if (ctx.signal.aborted || isAbortError(err)) throw err;
    await ctx.log(`Картинки поставщика не загружены: ${err instanceof Error ? err.message : String(err)}`, undefined, "warn");
  }
}

export const supplierManager: TaskRunner<z.infer<typeof ProductTargetSchema>, unknown> = {
  kind: "supplier-manager.find",
  agentId: "supplier-manager",
  label: "Поиск поставщиков",
  needsLlm: true,
  inputSchema: ProductTargetSchema,
  async run(ctx, input) {
    const products = await resolveProducts(ctx, input);
    const canSearch = await searchConfigured();
    const supplierIds: string[] = [];
    const approvalIds: string[] = [];
    const drafts: { product: string; subject: string; body: string; questions: string[] }[] = [];
    let i = 0;
    for (const product of products) {
      const base = Math.round((i / products.length) * 90);
      await ctx.progress(base + 5, `Поиск поставщиков: ${product.name}`);
      const query = await englishName(product, ctx.llm, ctx.signal);
      // Real offers first: CJ API (price, variants, US shipping), else AliExpress/Alibaba pages.
      const sourced = await sourceSuppliers(product, query, {
        taskId: ctx.taskId,
        signal: ctx.signal,
        log: (m, level) => ctx.log(m, undefined, level),
      });
      ctx.checkpoint();
      const evidence = await collectEvidence({
        taskId: ctx.taskId,
        productId: product.id,
        queries: canSearch ? [`${query} wholesale supplier`, `${query} dropshipping supplier US shipping`] : [],
        urls: input.urls,
        dataType: "supplier_page",
        signal: ctx.signal,
        log: (m, d) => ctx.log(m, d),
      });
      ctx.checkpoint();
      await addSupplierPictures(product.id, evidence, ctx);
      if (evidence.length === 0) {
        await ctx.log(`Для «${product.name}» нет доступных страниц поставщиков. Добавьте URL вручную или импортируйте CSV.`, undefined, "warn");
      }
      await ctx.progress(base + 45 / products.length, `Оценка поставщиков: ${product.name}`);
      const { data } = await ctx.llm.generateStructured({
        system: ctx.systemPrompt,
        temperature: ctx.temperature ?? undefined,
        signal: ctx.signal,
        schema: Output,
        prompt: `${productContext(product)}\n\nОцени поставщиков из источников. Если источников нет — массив suppliers пустой, но подготовь вопросы и письмо-запрос (шаблон без имени поставщика).\n\nИСТОЧНИКИ:\n${evidenceForPrompt(evidence)}`,
      });
      ctx.checkpoint();

      const created: { id: string; name: string; url: string | null }[] = sourced.map((s) => ({ id: s.id, name: s.name, url: s.url }));
      supplierIds.push(...sourced.map((s) => s.id));
      for (const s of data.suppliers) {
        const ev = s.ref ? refsToEvidence([s.ref], evidence)[0] : undefined;
        if (!ev) {
          await ctx.log(`Поставщик «${s.name}» пропущен: нет ссылки на доступный источник`, undefined, "warn");
          continue;
        }
        if (await db.supplier.findFirst({ where: { productId: product.id, url: ev.url }, select: { id: true } })) {
          continue; // already saved from CJ or a marketplace page
        }
        const verified = s.verifiedFacts.filter((f) => refsToEvidence([f.ref], evidence).length > 0).map((f) => f.statement);
        const downgraded = s.verifiedFacts.filter((f) => refsToEvidence([f.ref], evidence).length === 0).map((f) => f.statement);
        const row = await db.supplier.create({
          data: {
            name: s.name,
            url: ev.url,
            productId: product.id,
            unitPrice: usdPrice(ev),
            platform: platformOf(ev.url),
            priceBasis: usdPrice(ev) !== null ? (ev.status === "search_snippet" ? "search_snippet" : "markup") : null,
            priceNote: usdPrice(ev) !== null ? "цена со страницы, без доставки" : null,
            priceCheckedAt: new Date(),
            shippingDaysMin: s.shippingDaysMin,
            shippingDaysMax: s.shippingDaysMax,
            moq: s.moq,
            shippingOptions: JSON.stringify(s.shippingOptions),
            verifiedFacts: JSON.stringify(verified),
            unverifiedFacts: JSON.stringify([...s.unverifiedClaims, ...downgraded]),
            risks: JSON.stringify(s.risks),
            questions: JSON.stringify(data.questions),
            reviewsSummary: s.reviewsSummary,
            // Desk research can never justify "high" reliability.
            reliability: s.reliability === "high" ? "medium" : s.reliability,
            verification: "not_verified",
            method: "browser",
            sourceId: ev.sourceId,
            taskId: ctx.taskId,
          },
        });
        supplierIds.push(row.id);
        created.push({ id: row.id, name: row.name, url: row.url });
        if (row.unitPrice !== null) {
          await saveFact({ statement: `Цена у поставщика ${row.name}: $${row.unitPrice}`, kind: "fact", topic: "supplier", sourceId: ev.sourceId, productId: product.id, taskId: ctx.taskId });
        }
      }

      if (created.length === 0) {
        // No real supplier page → nobody to write to. Keep the draft as a template only.
        drafts.push({ product: product.name, subject: data.email.subject, body: data.email.body, questions: data.questions });
        await ctx.log("Поставщики с подтверждённым источником не найдены — письмо сохранено как черновик, подтверждение не запрашивается", undefined, "warn");
        i++;
        continue;
      }
      const { approval } = await requestApproval({
        agentId: "supplier-manager",
        sourceTaskId: ctx.taskId,
        parentId: ctx.parentId,
        actionType: "send_email",
        title: `Письмо поставщику: ${product.name}`,
        reason: "Уточнить цену, MOQ, сроки и стоимость доставки в США, возможность образца и брендирования до принятия решения.",
        payload: {
          to: created.map((c) => ({ supplier: c.name, page: c.url })),
          subject: data.email.subject,
          body: data.email.body,
          questions: data.questions,
          product: product.name,
        },
        consequences: "Письмо уйдёт поставщику от вашего имени. Персональные и платёжные данные в письме не передаются. Приложение не отправляет его само — после одобрения вы отправляете его вручную.",
      });
      approvalIds.push(approval.id);
      await ctx.log(`Подготовлено письмо поставщику — ждёт вашего решения`);
      i++;
    }
    return { supplierIds, approvalIds, drafts, productIds: products.map((p) => p.id) };
  },
};
