import { z } from "zod";

/**
 * Deterministic unit economics (per order). No value is ever guessed:
 * an unknown input makes every output that depends on it `null` and is
 * listed in `missing`. All money values are rounded to cents.
 *
 * Definitions
 *   revenue          = retail price
 *   productCost      = supplier unit price + shipping to customer
 *   fees             = revenue × (payment% + platform%) / 100 + payment fixed fee
 *   grossProfit      = revenue − productCost − fees          (before ads)
 *   taxes            = revenue × tax% / 100
 *   netProfit        = grossProfit − CPA − other costs − taxes
 *   breakEvenCpa     = grossProfit − other costs − taxes      (CPA at which net = 0)
 *   breakEvenRoas    = revenue / breakEvenCpa                 (null if breakEvenCpa ≤ 0)
 */
const money = z.number().min(0).max(1_000_000).nullable();
const percent = z.number().min(0).max(100).nullable();

export const UnitEconomicsInputSchema = z.object({
  retailPrice: money,
  costPrice: money,
  shippingCost: money,
  cpa: money,
  paymentFeePercent: percent,
  paymentFeeFixed: money,
  platformFeePercent: percent,
  taxPercent: percent,
  otherCostPerOrder: money,
});

export type UnitEconomicsInput = z.infer<typeof UnitEconomicsInputSchema>;

export const INPUT_LABELS: Record<keyof UnitEconomicsInput, string> = {
  retailPrice: "Розничная цена",
  costPrice: "Закупочная цена",
  shippingCost: "Доставка",
  cpa: "CPA (стоимость покупателя)",
  paymentFeePercent: "Комиссия платёжной системы, %",
  paymentFeeFixed: "Фиксированная комиссия за платёж",
  platformFeePercent: "Комиссия платформы, %",
  taxPercent: "Налоги, %",
  otherCostPerOrder: "Прочие расходы на заказ",
};

export interface UnitEconomicsResult {
  revenue: number | null;
  productCost: number | null;
  fees: number | null;
  grossProfit: number | null;
  grossMargin: number | null;
  adCost: number | null;
  otherCosts: number | null;
  taxes: number | null;
  netProfit: number | null;
  netMargin: number | null;
  breakEvenCpa: number | null;
  breakEvenRoas: number | null;
  /** Inputs that are unknown, with human labels */
  missing: { key: keyof UnitEconomicsInput; label: string }[];
  /** True when every output could be computed */
  complete: boolean;
  warnings: string[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const round4 = (n: number) => Math.round(n * 10000) / 10000;

function sum(...values: (number | null)[]): number | null {
  if (values.some((v) => v === null)) return null;
  return (values as number[]).reduce((a, b) => a + b, 0);
}

export function calculateUnitEconomics(raw: UnitEconomicsInput): UnitEconomicsResult {
  const input = UnitEconomicsInputSchema.parse(raw);
  const missing = (Object.keys(INPUT_LABELS) as (keyof UnitEconomicsInput)[])
    .filter((k) => input[k] === null)
    .map((key) => ({ key, label: INPUT_LABELS[key] }));

  const revenue = input.retailPrice;
  const productCost = sum(input.costPrice, input.shippingCost);
  const fees =
    revenue === null || input.paymentFeePercent === null || input.platformFeePercent === null || input.paymentFeeFixed === null
      ? null
      : (revenue * (input.paymentFeePercent + input.platformFeePercent)) / 100 + input.paymentFeeFixed;
  const grossProfit = revenue === null || productCost === null || fees === null ? null : revenue - productCost - fees;
  const taxes = revenue === null || input.taxPercent === null ? null : (revenue * input.taxPercent) / 100;
  const netProfit = grossProfit === null ? null : sum(grossProfit, input.cpa === null ? null : -input.cpa, input.otherCostPerOrder === null ? null : -input.otherCostPerOrder, taxes === null ? null : -taxes);
  const breakEvenCpa = sum(grossProfit, input.otherCostPerOrder === null ? null : -input.otherCostPerOrder, taxes === null ? null : -taxes);

  const warnings: string[] = [];
  if (revenue !== null && revenue === 0) warnings.push("Розничная цена равна 0 — маржинальность не определена.");
  if (breakEvenCpa !== null && breakEvenCpa <= 0) warnings.push("Товар убыточен даже без рекламы: CPA безубыточности ≤ 0.");
  if (netProfit !== null && netProfit < 0) warnings.push("При заданном CPA чистая прибыль отрицательная.");

  return {
    revenue: revenue === null ? null : round2(revenue),
    productCost: productCost === null ? null : round2(productCost),
    fees: fees === null ? null : round2(fees),
    grossProfit: grossProfit === null ? null : round2(grossProfit),
    grossMargin: grossProfit === null || !revenue ? null : round4(grossProfit / revenue),
    adCost: input.cpa === null ? null : round2(input.cpa),
    otherCosts: input.otherCostPerOrder === null ? null : round2(input.otherCostPerOrder),
    taxes: taxes === null ? null : round2(taxes),
    netProfit: netProfit === null ? null : round2(netProfit),
    netMargin: netProfit === null || !revenue ? null : round4(netProfit / revenue),
    breakEvenCpa: breakEvenCpa === null ? null : round2(breakEvenCpa),
    breakEvenRoas: breakEvenCpa === null || breakEvenCpa <= 0 || revenue === null ? null : round2(revenue / breakEvenCpa),
    missing,
    complete: missing.length === 0,
    warnings,
  };
}

/** Price × CPA scenario grid; each cell is a full calculation. */
export function scenarioGrid(base: UnitEconomicsInput, prices: number[], cpas: number[]) {
  return prices.map((price) => ({
    price,
    cells: cpas.map((cpa) => ({ cpa, result: calculateUnitEconomics({ ...base, retailPrice: price, cpa }) })),
  }));
}
