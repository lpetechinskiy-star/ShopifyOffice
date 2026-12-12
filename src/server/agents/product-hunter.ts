import { z } from "zod";
import { db } from "@/lib/db";
import { CRITERIA, computeScore } from "@/lib/domain/scoring";
import { collectEvidence, evidenceForPrompt } from "@/server/research/evidence";
import { searchConfigured } from "@/server/research/search";
import { BasisSchema, LevelSchema, honestBasis, refsToEvidence, saveFact, usdPrice } from "@/server/agents/shared";
import type { TaskRunner } from "@/server/agents/types";
import { findProductImages } from "@/server/images/find";
import { isAbortError } from "@/server/errors";

export const ProductHunterInput = z.object({
  query: z.string().trim().min(2).max(200),
  market: z.string().default("US"),
  urls: z.array(z.string().trim().max(2000)).max(10).default([]),
  maxCandidates: z.number().int().min(1).max(8).default(5),
});

const Candidate = z.object({
  name: z.string().min(2).max(120),
  /** for the image search; the name itself may be Russian */
  nameEn: z.string().max(120).optional().describe("название товара на английском"),
  description: z.string().max(600),
  category: z.string().max(80),
  problem: z.string().max(400),
  audience: z.string().max(300),
  wowFactor: z.string().max(300),
  advantages: z.array(z.string().max(200)).max(6),
  risks: z.array(z.string().max(200)).max(6),
  competitors: z.array(z.string().max(200)).max(6),
  evidenceRefs: z.array(z.string()).max(8),
  priceRef: z.string().nullable(),
  criteria: z.object(Object.fromEntries(CRITERIA.map((c) => [c, z.number().min(1).max(5)])) as Record<(typeof CRITERIA)[number], z.ZodNumber>),
  criteriaNotes: z.string().max(500),
  demand: z.object({ level: LevelSchema, basis: BasisSchema, refs: z.array(z.string()).max(6) }),
});

export const Output = z.object({
  candidates: z.array(Candidate).min(0).max(8),
  dataGaps: z.array(z.string().max(300)).max(6),
});

export const productHunter: TaskRunner<z.infer<typeof ProductHunterInput>, unknown> = {
  kind: "product-hunter.research",
  agentId: "product-hunter",
  label: "Поиск товаров",
  needsLlm: true,
  inputSchema: ProductHunterInput,
  async run(ctx, input) {
    await ctx.progress(5, "Сбор источников");
    const canSearch = await searchConfigured();
    if (!canSearch && input.urls.length === 0) {
      await ctx.log("Поиск (SearXNG) не настроен и URL не переданы — кандидаты будут только гипотезами модели", undefined, "warn");
    }
    const evidence = await collectEvidence({
      taskId: ctx.taskId,
      queries: canSearch ? [`${input.query} best seller`, `${input.query} product reviews`] : [],
      urls: input.urls,
      dataType: "product_page",
      signal: ctx.signal,
      log: (m, d) => ctx.log(m, d),
    });
    ctx.checkpoint();
    await ctx.progress(40, `Анализ кандидатов (источников: ${evidence.length})`);

    const { data, model } = await ctx.llm.generateStructured({
      system: ctx.systemPrompt,
      temperature: ctx.temperature ?? undefined,
      signal: ctx.signal,
      schema: Output,
      prompt: `Запрос пользователя: «${input.query}». Рынок: ${input.market}.
Предложи до ${input.maxCandidates} кандидатов. Отсортируй по перспективности.

ИСТОЧНИКИ:
${evidenceForPrompt(evidence)}`,
    });
    ctx.checkpoint();
    await ctx.progress(80, "Сохранение кандидатов");

    const productIds: string[] = [];
    for (const c of data.candidates.slice(0, input.maxCandidates)) {
      const refs = refsToEvidence(c.evidenceRefs, evidence);
      const priceEvidence = c.priceRef ? refsToEvidence([c.priceRef], evidence)[0] : undefined;
      const retailPrice = usdPrice(priceEvidence);
      const breakdown = computeScore(c.criteria, refs.length);
      const demandRefs = refsToEvidence(c.demand.refs, evidence);
      const demandBasis = honestBasis(c.demand.basis, demandRefs.length);
      const rationale = [
        `Оценка ${breakdown.total}/100: критерии модели ${breakdown.criteriaPoints}/70, подтверждающие источники ${breakdown.evidencePoints}/30 (${refs.length}).`,
        breakdown.capped ? "Без источников оценка ограничена 60 — это гипотеза модели." : null,
        c.criteriaNotes,
      ]
        .filter(Boolean)
        .join(" ");
      const existing = await db.product.findFirst({ where: { name: c.name } });
      const data = {
        name: c.name,
        nameEn: c.nameEn?.trim() || null,
        description: c.description,
        category: c.category,
        problem: c.problem,
        audience: c.audience,
        advantages: JSON.stringify([c.wowFactor && `Вау-эффект: ${c.wowFactor}`, ...c.advantages].filter(Boolean)),
        risks: JSON.stringify(c.risks),
        competitors: JSON.stringify(c.competitors),
        retailPrice,
        retailSourceId: retailPrice !== null ? priceEvidence!.sourceId : null,
        demand: c.demand.level,
        demandBasis,
        score: breakdown.total,
        scoreBreakdown: JSON.stringify(breakdown),
        scoreRationale: rationale,
        imageUrl: refs.find((e) => e.image)?.image ?? null,
        taskId: ctx.taskId,
        researchedAt: new Date(),
      };
      const product = existing
        ? await db.product.update({ where: { id: existing.id }, data })
        : await db.product.create({ data });
      productIds.push(product.id);
      for (const e of refs) await db.source.update({ where: { id: e.sourceId }, data: { productId: product.id } });
      if (retailPrice !== null) {
        await saveFact({ statement: `Цена на странице: $${retailPrice}`, kind: "fact", topic: "price", sourceId: priceEvidence!.sourceId, productId: product.id, taskId: ctx.taskId });
      }
      await saveFact({
        statement: `Сигнал спроса: ${c.demand.level}`,
        kind: demandBasis,
        topic: "demand",
        sourceId: demandRefs[0]?.sourceId ?? null,
        productId: product.id,
        taskId: ctx.taskId,
      });
      await ctx.log(`Кандидат: ${product.name} — ${breakdown.total}/100`);
    }
    for (const gap of data.dataGaps) await ctx.log(`Пробел в данных: ${gap}`, undefined, "warn");

    // Real product photos from the opened pages (or an image search); a
    // picture that cannot be fetched never fails the research itself.
    await ctx.progress(90, "Картинки товаров");
    let pictures = 0;
    for (const id of productIds) {
      ctx.checkpoint();
      try {
        pictures += (await findProductImages(id, { signal: ctx.signal, llm: ctx.llm, refetchPages: 0, log: (m) => ctx.log(m) })).added;
      } catch (err) {
        if (ctx.signal.aborted || isAbortError(err)) throw err;
        await ctx.log(`Картинки не загружены: ${err instanceof Error ? err.message : String(err)}`, undefined, "warn");
      }
    }
    if (pictures) await ctx.log(`Картинок товаров сохранено: ${pictures}`);

    return {
      productIds,
      candidates: productIds.length,
      sourcesUsed: evidence.length,
      mode: evidence.length > 0 ? "evidence" : "hypothesis",
      dataGaps: data.dataGaps,
      model,
    };
  },
};
