import { z } from "zod";
import { INPUT_LABELS, type UnitEconomicsInput, type UnitEconomicsResult } from "@/lib/finance/unit-economics";
import { formatDateTime } from "@/lib/format";
import { Section } from "@/components/common/section";
import { ResultTable } from "@/components/profit/result-table";
import { money } from "@/components/profit/money";
import { cn } from "@/lib/utils";

const PROVENANCE: Record<string, string> = { user: "вы", source: "источник", settings: "настройки", unknown: "нет данных" };

const Stored = z.object({
  input: z.record(z.string(), z.number().nullable()),
  result: z.custom<UnitEconomicsResult>((v) => typeof v === "object" && v !== null && "missing" in v),
  scenarios: z.array(z.object({ price: z.number(), cells: z.array(z.object({ cpa: z.number(), result: z.custom<UnitEconomicsResult>() })) })).catch([]),
  provenance: z.record(z.string(), z.string()).catch({}),
});

/** A stored Profit Analyst report (all numbers computed in TypeScript). */
export function ProfitReportView({ data, title, createdAt }: { data: unknown; title: string; createdAt: string }) {
  const parsed = Stored.safeParse(data);
  if (!parsed.success) return null;
  const { input, result, scenarios, provenance } = parsed.data;
  return (
    <Section title={title} description={`Рассчитано ${formatDateTime(createdAt)} · формулы TypeScript, без модели`}>
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <div className="mb-1.5 text-[12px] text-muted-foreground">Входные данные</div>
          <dl className="divide-y text-[13px]">
            {(Object.keys(INPUT_LABELS) as (keyof UnitEconomicsInput)[]).map((k) => {
              const src = provenance[k] ?? (k.toLowerCase().includes("fee") || k === "taxPercent" || k === "otherCostPerOrder" ? provenance.fees : undefined);
              const v = input[k];
              return (
                <div key={k} className="flex items-center justify-between gap-2 py-1.5">
                  <dt className="text-muted-foreground">{INPUT_LABELS[k]}</dt>
                  <dd className="text-right">
                    <span className="font-mono tabular-nums">{v === null || v === undefined ? "—" : k.endsWith("Percent") ? `${v}%` : money(v)}</span>
                    {src && <span className="ml-1.5 text-[11px] text-muted-foreground">({src.startsWith("supplier:") ? `поставщик ${src.slice(9)}` : (PROVENANCE[src] ?? src)})</span>}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
        <div>
          <div className="mb-1.5 text-[12px] text-muted-foreground">Результат на один заказ</div>
          <ResultTable r={result} />
        </div>
      </div>
      {scenarios.length > 0 && (
        <div className="mt-5 overflow-x-auto">
          <div className="mb-1.5 text-[12px] text-muted-foreground">Сценарии: чистая прибыль при разной цене и CPA</div>
          <table className="text-[12.5px]">
            <thead>
              <tr className="text-muted-foreground">
                <th className="py-1 pr-4 text-left font-medium">Цена \ CPA</th>
                {scenarios[0].cells.map((c) => (
                  <th key={c.cpa} className="px-3 py-1 text-right font-mono font-medium">{money(c.cpa)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {scenarios.map((row) => (
                <tr key={row.price} className="border-t">
                  <td className="py-1.5 pr-4 font-mono">{money(row.price)}</td>
                  {row.cells.map((c) => (
                    <td key={c.cpa} className={cn("px-3 py-1.5 text-right font-mono tabular-nums", c.result.netProfit === null ? "text-muted-foreground" : c.result.netProfit >= 0 ? "text-brand" : "text-status-error")}>
                      {money(c.result.netProfit)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}
