import { z } from "zod";
import { db } from "@/lib/db";
import { calculateUnitEconomics, scenarioGrid, type UnitEconomicsInput } from "@/lib/finance/unit-economics";
import { getSettings } from "@/server/settings";
import { ProductTargetSchema, resolveProducts } from "@/server/agents/shared";
import type { TaskRunner } from "@/server/agents/types";
import { hostLabel } from "@/lib/domain/sourced";

/** Where a number of the calculation came from: «$9.40 · CJ · 12.12.2026». */
interface Origin {
  platform: string;
  url: string | null;
  at: string;
  note?: string | null;
}

async function sourceOrigin(id: string | null): Promise<Origin | null> {
  if (!id) return null;
  const s = await db.source.findUnique({ where: { id }, select: { url: true, retrievedAt: true } });
  return s ? { platform: hostLabel(s.url), url: s.url, at: s.retrievedAt.toISOString() } : null;
}

const Input = ProductTargetSchema.extend({
  overrides: z
    .object({
      retailPrice: z.number().min(0).nullable().optional(),
      costPrice: z.number().min(0).nullable().optional(),
      shippingCost: z.number().min(0).nullable().optional(),
      cpa: z.number().min(0).nullable().optional(),
    })
    .default({}),
});

/** No LLM: every number comes from sources, settings or user input. */
export const profitAnalyst: TaskRunner<z.infer<typeof Input>, unknown> = {
  kind: "profit-analyst.calculate",
  agentId: "profit-analyst",
  label: "Юнит-экономика",
  needsLlm: false,
  inputSchema: Input,
  async run(ctx, input) {
    const products = await resolveProducts(ctx, input);
    const finance = await getSettings("finance");
    const reportIds: string[] = [];
    for (const product of products) {
      ctx.checkpoint();
      await ctx.progress(30, `Расчёт: ${product.name}`);
      const suppliers = await db.supplier.findMany({
        where: { productId: product.id, unitPrice: { not: null }, verification: { not: "rejected" } },
        orderBy: { unitPrice: "asc" },
      });
      const cheapest = suppliers[0] ?? null;
      // Rule of numbers: a price without a source is not used.
      const retailOrigin = await sourceOrigin(product.retailSourceId);
      const costOrigin = cheapest ? null : await sourceOrigin(product.costSourceId);
      const supplierOrigin: Origin | null = cheapest
        ? {
            platform: cheapest.platform ?? (cheapest.url ? hostLabel(cheapest.url) : cheapest.name),
            url: cheapest.url,
            at: (cheapest.priceCheckedAt ?? cheapest.createdAt).toISOString(),
            note: cheapest.priceNote,
          }
        : null;
      const base: UnitEconomicsInput = {
        retailPrice: input.overrides.retailPrice ?? (retailOrigin ? product.retailPrice : null) ?? null,
        costPrice: input.overrides.costPrice ?? cheapest?.unitPrice ?? (costOrigin ? product.costPrice : null) ?? null,
        shippingCost: input.overrides.shippingCost ?? cheapest?.shippingCost ?? null,
        cpa: input.overrides.cpa ?? finance.defaultCpa,
        paymentFeePercent: finance.paymentFeePercent,
        paymentFeeFixed: finance.paymentFeeFixed,
        platformFeePercent: finance.platformFeePercent,
        taxPercent: finance.taxPercent,
        otherCostPerOrder: finance.otherCostPerOrder,
      };
      const result = calculateUnitEconomics(base);
      const prices = base.retailPrice ? [0.8, 1, 1.2].map((k) => Math.round(base.retailPrice! * k * 100) / 100) : [];
      const cpas = result.breakEvenCpa && result.breakEvenCpa > 0 ? [0.5, 0.75, 1].map((k) => Math.round(result.breakEvenCpa! * k * 100) / 100) : base.cpa !== null ? [base.cpa] : [];
      const scenarios = prices.length && cpas.length ? scenarioGrid(base, prices, cpas) : [];
      const provenance = {
        retailPrice: input.overrides.retailPrice != null ? "user" : retailOrigin && product.retailPrice !== null ? "source" : "unknown",
        costPrice: input.overrides.costPrice != null ? "user" : cheapest?.unitPrice != null ? `supplier:${cheapest.name}` : costOrigin && product.costPrice !== null ? "source" : "unknown",
        shippingCost: input.overrides.shippingCost != null ? "user" : cheapest?.shippingCost != null ? `supplier:${cheapest.name}` : "unknown",
        cpa: input.overrides.cpa != null ? "user" : finance.defaultCpa !== null ? "settings" : "unknown",
        fees: "settings",
      };
      const origins: Record<string, Origin | null> = {
        retailPrice: input.overrides.retailPrice != null ? null : retailOrigin,
        costPrice: input.overrides.costPrice != null ? null : cheapest?.unitPrice != null ? supplierOrigin : costOrigin,
        shippingCost: input.overrides.shippingCost != null || cheapest?.shippingCost == null ? null : supplierOrigin,
      };
      const summary = result.complete
        ? `Чистая прибыль на заказ $${result.netProfit}, маржа ${Math.round((result.netMargin ?? 0) * 100)}%, CPA безубыточности $${result.breakEvenCpa}.`
        : `Недостаточно данных для полного расчёта. Не хватает: ${result.missing.map((m) => m.label).join(", ")}.`;
      const report = await db.report.create({
        data: {
          kind: "profit",
          title: `Юнит-экономика: ${product.name}`,
          summary,
          data: JSON.stringify({ input: base, result, scenarios, provenance, origins, supplier: cheapest ? { id: cheapest.id, name: cheapest.name } : null }),
          productId: product.id,
          taskId: ctx.taskId,
        },
      });
      // keep the product's purchase price in step with the cheapest sourced offer
      if (cheapest?.unitPrice != null && cheapest.sourceId && (product.costPrice !== cheapest.unitPrice || product.costSourceId !== cheapest.sourceId)) {
        await db.product.update({ where: { id: product.id }, data: { costPrice: cheapest.unitPrice, costSourceId: cheapest.sourceId } });
      }
      reportIds.push(report.id);
      await ctx.log(summary);
    }
    return { reportIds, productIds: products.map((p) => p.id) };
  },
};
