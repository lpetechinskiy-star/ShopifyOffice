import { z } from "zod";
import { db } from "@/lib/db";
import { collectEvidence, evidenceForPrompt } from "@/server/research/evidence";
import { ProductTargetSchema, productContext, resolveProducts } from "@/server/agents/shared";
import type { TaskRunner } from "@/server/agents/types";

export const StorePlanSchema = z.object({
  productTitle: z.string().max(150),
  shortDescription: z.string().max(600),
  bullets: z.array(z.string().max(200)).min(3).max(7),
  pageSections: z.array(z.object({ heading: z.string().max(120), content: z.string().max(800) })).min(3).max(8),
  faq: z.array(z.object({ q: z.string().max(200), a: z.string().max(600) })).min(3).max(10),
  trustElements: z.array(z.string().max(200)).max(8),
  launchChecklist: z.array(z.object({ item: z.string().max(200), why: z.string().max(300) })).min(5).max(20),
  conversionRecommendations: z.array(z.string().max(300)).max(10),
  contentWarnings: z.array(z.string().max(300)).max(8),
  storeObservations: z.array(z.string().max(300)).max(8),
});

const Input = ProductTargetSchema.extend({ storeUrl: z.string().trim().max(2000).optional() });

export const storeManager: TaskRunner<z.infer<typeof Input>, unknown> = {
  kind: "store-manager.plan",
  agentId: "store-manager",
  label: "Подготовка магазина",
  needsLlm: true,
  inputSchema: Input,
  async run(ctx, input) {
    const products = await resolveProducts(ctx, input);
    const storeEvidence = input.storeUrl
      ? await collectEvidence({ taskId: ctx.taskId, urls: [input.storeUrl], dataType: "other", signal: ctx.signal, log: (m, d) => ctx.log(m, d) })
      : [];
    const reportIds: string[] = [];
    let i = 0;
    for (const product of products) {
      await ctx.progress(Math.round((i / products.length) * 90) + 5, `Карточка товара: ${product.name}`);
      const market = await db.report.findFirst({ where: { kind: "market", productId: product.id }, orderBy: { createdAt: "desc" } });
      const { data } = await ctx.llm.generateStructured({
        system: ctx.systemPrompt,
        temperature: ctx.temperature ?? undefined,
        signal: ctx.signal,
        schema: StorePlanSchema,
        prompt: `${productContext(product)}
${market ? `Краткие выводы анализа рынка: ${market.summary}` : "Анализа рынка нет."}
${input.storeUrl ? `Текущий магазин пользователя (публичная страница):\n${evidenceForPrompt(storeEvidence, 3000)}` : "Магазин пользователя не указан — storeObservations оставь пустым."}

Подготовь материалы для product page и запуска.`,
      });
      ctx.checkpoint();
      const report = await db.report.create({
        data: {
          kind: "store",
          title: `Карточка товара: ${product.name}`,
          summary: data.shortDescription,
          data: JSON.stringify({ ...data, shopifyConnected: false }),
          productId: product.id,
          taskId: ctx.taskId,
        },
      });
      reportIds.push(report.id);
      await ctx.log(`Материалы для магазина подготовлены: ${product.name}`);
      i++;
    }
    return { reportIds, productIds: products.map((p) => p.id) };
  },
};
