import { z } from "zod";
import { db } from "@/lib/db";
import { ProductTargetSchema, productContext, resolveProducts } from "@/server/agents/shared";
import type { TaskRunner } from "@/server/agents/types";

export const Output = z.object({
  concepts: z
    .array(
      z.object({
        title: z.string().max(120),
        platform: z.enum(["tiktok", "meta", "both"]),
        audience: z.string().max(300),
        hook: z.string().max(300),
        problem: z.string().max(400),
        solution: z.string().max(400),
        demo: z.string().max(400),
        cta: z.string().max(150),
        script: z.array(z.string().max(300)).min(2).max(8),
        adCopy: z.string().max(800),
        rationale: z.string().max(500),
        risks: z.array(z.string().max(300)).max(5),
      }),
    )
    .min(1)
    .max(5),
});

async function marketContext(productId: string): Promise<string> {
  const report = await db.report.findFirst({ where: { kind: "market", productId }, orderBy: { createdAt: "desc" } });
  if (!report) return "Отчёта по рынку нет — опирайся только на описание товара, всё остальное — гипотезы.";
  try {
    const d = JSON.parse(report.data) as { complaints?: { text: string }[]; adAngles?: { text: string }[]; audience?: string };
    return [
      `Аудитория (из анализа рынка): ${d.audience ?? "нет данных"}`,
      `Жалобы покупателей: ${(d.complaints ?? []).map((c) => c.text).join("; ") || "нет данных"}`,
      `Рекламные углы конкурентов: ${(d.adAngles ?? []).map((a) => a.text).join("; ") || "нет данных"}`,
    ].join("\n");
  } catch {
    return "Отчёт по рынку повреждён.";
  }
}

export const adStrategist: TaskRunner<z.infer<typeof ProductTargetSchema>, unknown> = {
  kind: "ad-strategist.concepts",
  agentId: "ad-strategist",
  label: "Рекламные концепции",
  needsLlm: true,
  inputSchema: ProductTargetSchema,
  async run(ctx, input) {
    const products = await resolveProducts(ctx, input);
    const conceptIds: string[] = [];
    let i = 0;
    for (const product of products) {
      await ctx.progress(Math.round((i / products.length) * 90) + 5, `Концепции: ${product.name}`);
      const { data } = await ctx.llm.generateStructured({
        system: ctx.systemPrompt,
        temperature: ctx.temperature ?? 0.7,
        signal: ctx.signal,
        schema: Output,
        prompt: `${productContext(product)}\n${await marketContext(product.id)}\n\nПредложи 3–4 разные рекламные концепции (разные углы).`,
      });
      ctx.checkpoint();
      for (const c of data.concepts) {
        const row = await db.adConcept.create({
          data: {
            productId: product.id,
            title: c.title,
            platform: c.platform,
            audience: c.audience,
            hook: c.hook,
            problem: c.problem,
            solution: c.solution,
            demo: c.demo,
            cta: c.cta,
            rationale: c.rationale,
            script: JSON.stringify(c.script),
            adCopy: c.adCopy,
            risks: JSON.stringify(c.risks),
            taskId: ctx.taskId,
          },
        });
        conceptIds.push(row.id);
      }
      await ctx.log(`Концепций для «${product.name}»: ${data.concepts.length}`);
      i++;
    }
    return { conceptIds, productIds: products.map((p) => p.id) };
  },
};
