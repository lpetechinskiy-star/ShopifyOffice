import type { UnitEconomicsResult } from "@/lib/finance/unit-economics";
import { cn } from "@/lib/utils";
import { money, pct } from "@/components/profit/money";

/** Per-order breakdown; unknown values are shown as "—", never guessed. */
export function ResultTable({ r }: { r: UnitEconomicsResult }) {
  const rows: [string, string, boolean?][] = [
    ["Выручка", money(r.revenue)],
    ["Себестоимость с доставкой", money(r.productCost === null ? null : -r.productCost)],
    ["Комиссии", money(r.fees === null ? null : -r.fees)],
    ["Валовая прибыль", money(r.grossProfit), true],
    ["Валовая маржа", pct(r.grossMargin)],
    ["Реклама (CPA)", money(r.adCost === null ? null : -r.adCost)],
    ["Прочие расходы", money(r.otherCosts === null ? null : -r.otherCosts)],
    ["Налоги", money(r.taxes === null ? null : -r.taxes)],
    ["Чистая прибыль", money(r.netProfit), true],
    ["Чистая маржа", pct(r.netMargin)],
    ["CPA безубыточности", money(r.breakEvenCpa), true],
    ["ROAS безубыточности", r.breakEvenRoas === null ? "—" : `${r.breakEvenRoas}×`],
  ];
  return (
    <div>
      <dl className="divide-y text-[13px]" data-testid="profit-result">
        {rows.map(([label, value, strong]) => (
          <div key={label} className="flex items-center justify-between py-1.5">
            <dt className={cn(strong ? "font-medium" : "text-muted-foreground")}>{label}</dt>
            <dd className={cn("font-mono tabular-nums", strong && "font-medium", label === "Чистая прибыль" && r.netProfit !== null && (r.netProfit >= 0 ? "text-brand" : "text-status-error"))}>{value}</dd>
          </div>
        ))}
      </dl>
      {r.missing.length > 0 && (
        <p className="mt-3 rounded-lg bg-status-approval/10 p-2.5 text-[12.5px] text-status-approval">
          Не хватает данных: {r.missing.map((m) => m.label).join(", ")}. Зависимые показатели не рассчитаны.
        </p>
      )}
      {r.warnings.map((w) => (
        <p key={w} className="mt-2 text-[12.5px] text-status-error">{w}</p>
      ))}
    </div>
  );
}
