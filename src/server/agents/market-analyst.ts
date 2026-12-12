import { z } from "zod";
import { db } from "@/lib/db";
import { collectEvidence, evidenceForPrompt } from "@/server/research/evidence";
import { searchConfigured } from "@/server/research/search";
import {
  BasisSchema,
  LevelSchema,
  ProductTargetSchema,
  honestBasis,
  productContext,
  refsToEvidence,
  resolveProducts,
  saveFact,
  usdPrice,
} from "@/server/agents/shared";
import type { TaskRunner } from "@/server/agents/types";
import { isAbortError } from "@/server/errors";
import { englishName } from "@/server/images/find";
import { collectCompetitorPrices, type CompetitorPrice } from "@/server/research/prices";

const Assessment = z.object({ level: LevelSchema, basis: BasisSchema, explanation: z.string().max(600), refs: z.array(z.string()).max(6) });
const RefText = z.object({ text: z.string().max(400), refs: z.array(z.string()).max(6) });

export const MarketReportSchema = z.object({
  demand: Assessment,
  competition: Assessment,
  saturation: Assessment,
  competitors: z
    .array(
      z.object({
        name: z.string().max(120),
        url: z.string().nullable(),
        priceRef: z.string().nullable(),
        strengths: z.array(z.string().max(200)).max(5),
        weaknesses: z.array(z.string().max(200)).max(5),
        refs: z.array(z.string()).max(6),
      }),
    )
    .max(8),
  complaints: z.array(RefText).max(8),
  trends: z.array(RefText.extend({ basis: BasisSchema })).max(6),
  adAngles: z.array(RefText).max(6),
  audience: z.string().max(600),
  opportunities: z.array(z.string().max(300)).max(6),
  risks: z.array(z.string().max(300)).max(6),
  entryDifficulty: LevelSchema,
  summary: z.string().max(800),
});

export const marketAnalyst: TaskRunner<z.infer<typeof ProductTargetSchema>, unknown> = {
  kind: "market-analyst.analyze",
  agentId: "market-analyst",
  label: "Анализ рынка",
  needsLlm: true,
  inputSchema: ProductTargetSchema,
  async run(ctx, input) {
    const products = await resolveProducts(ctx, input);
    const canSearch = await searchConfigured();
    const reportIds: string[] = [];
    let i = 0;
    for (const product of products) {
      const base = Math.round((i / products.length) * 90);
      await ctx.progress(base + 5, `Источники: ${product.name}`);
      const query = await englishName(product, ctx.llm, ctx.signal);
      // Competitor prices on Amazon, Walmart, TikTok Shop and Etsy: each with its link and date.
      let competitorPrices: CompetitorPrice[] = [];
      try {
        competitorPrices = await collectCompetitorPrices(product, query, { taskId: ctx.taskId, log: (m) => ctx.log(m) });
      } catch (err) {
        if (ctx.signal.aborted || isAbortError(err)) throw err;
        await ctx.log(`Цены конкурентов не собраны: ${err instanceof Error ? err.message : String(err)}`, undefined, "warn");
      }
      ctx.checkpoint();
      const evidence = await collectEvidence({
        taskId: ctx.taskId,
        productId: product.id,
        queries: canSearch ? [`${query} reviews complaints`, `${query} trend ${new Date().getFullYear()}`] : [],
        urls: input.urls,
        dataType: "competitor_page",
        signal: ctx.signal,
        log: (m, d) => ctx.log(m, d),
      });
      ctx.checkpoint();
      await ctx.progress(base + 40 / products.length, `Анализ рынка: ${product.name}`);
      const { data } = await ctx.llm.generateStructured({
        system: ctx.systemPrompt,
        temperature: ctx.temperature ?? undefined,
        signal: ctx.signal,
        schema: MarketReportSchema,
        prompt: `${productContext(product)}\n\nПроведи анализ рынка США для этого товара.${
          competitorPrices.length
            ? `\n\nЦЕНЫ КОНКУРЕНТОВ (из объявлений, ${competitorPrices[0].retrievedAt.toISOString().slice(0, 10)}):\n${competitorPrices.map((c) => `- $${c.amount} · ${c.platform} · ${c.title}`).join("\n")}`
            : ""
        }\n\nИСТОЧНИКИ:\n${evidenceForPrompt(evidence)}`,
      });
      ctx.checkpoint();

      // Deterministic honesty pass: bases without valid refs become hypotheses,
      // competitor prices come only from structured page data.
      const fix = <T extends { basis: z.infer<typeof BasisSchema>; refs: string[] }>(a: T) => ({
        ...a,
        basis: honestBasis(a.basis, refsToEvidence(a.refs, evidence).length),
        sources: refsToEvidence(a.refs, evidence).map((e) => ({ ref: e.ref, url: e.url, sourceId: e.sourceId })),
      });
      const report = {
        ...data,
        demand: fix(data.demand),
        competition: fix(data.competition),
        saturation: fix(data.saturation),
        competitors: data.competitors.map((c) => {
          const priceEv = c.priceRef ? refsToEvidence([c.priceRef], evidence)[0] : undefined;
          return { ...c, price: usdPrice(priceEv), priceSourceUrl: usdPrice(priceEv) !== null ? priceEv!.url : null };
        }),
        trends: data.trends.map(fix),
        competitorPrices: competitorPrices.map((c) => ({ ...c, retrievedAt: c.retrievedAt.toISOString() })),
        sourcesAccessible: evidence.length,
      };
      const saved = await db.report.create({
        data: {
          kind: "market",
          title: `Рынок: ${product.name}`,
          summary: data.summary,
          data: JSON.stringify(report),
          productId: product.id,
          taskId: ctx.taskId,
        },
      });
      reportIds.push(saved.id);
      await db.product.update({
        where: { id: product.id },
        data: {
          demand: report.demand.level,
          demandBasis: report.demand.basis,
          competition: report.competition.level,
          competitionBasis: report.competition.basis,
          status: product.status === "new" ? "researching" : product.status,
        },
      });
      for (const [topic, a] of [["demand", report.demand], ["competition", report.competition]] as const) {
        await saveFact({ statement: `${topic === "demand" ? "Спрос" : "Конкуренция"}: ${a.level}. ${a.explanation}`, kind: a.basis, topic, sourceId: a.sources[0]?.sourceId, productId: product.id, taskId: ctx.taskId });
      }
      for (const c of data.complaints) {
        const ev = refsToEvidence(c.refs, evidence);
        await saveFact({ statement: `Жалоба покупателей: ${c.text}`, kind: honestBasis("fact", ev.length), topic: "review", sourceId: ev[0]?.sourceId, productId: product.id, taskId: ctx.taskId });
      }
      await ctx.log(`Отчёт по рынку сохранён: ${product.name}`);
      i++;
    }
    return { reportIds, productIds: products.map((p) => p.id) };
  },
};
