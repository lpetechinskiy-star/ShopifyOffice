"use client";

import { callAction } from "@/lib/guard-action";
import { useMemo, useState, useTransition } from "react";
import { LoaderCircle, Save } from "lucide-react";
import { calculateUnitEconomics, INPUT_LABELS, type UnitEconomicsInput } from "@/lib/finance/unit-economics";
import { saveCalculationAction } from "@/app/actions/settings";
import { ResultTable } from "@/components/profit/result-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface CalcProduct {
  id: string;
  name: string;
  retailPrice: number | null;
  costPrice: number | null;
  shippingCost: number | null;
}

const KEYS = Object.keys(INPUT_LABELS) as (keyof UnitEconomicsInput)[];

function toText(v: number | null): string {
  return v === null ? "" : String(v);
}
function toNumber(s: string): number | null {
  const t = s.trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/**
 * Interactive unit-economics calculator. The maths is the same tested
 * TypeScript function the Profit Analyst agent uses; empty fields stay
 * unknown and are never replaced by assumptions.
 */
export function ProfitCalculator({ defaults, products }: { defaults: UnitEconomicsInput; products: CalcProduct[] }) {
  const [values, setValues] = useState<Record<keyof UnitEconomicsInput, string>>(() => Object.fromEntries(KEYS.map((k) => [k, toText(defaults[k])])) as Record<keyof UnitEconomicsInput, string>);
  const [productId, setProductId] = useState("");
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState<{ ok: boolean; message: string } | null>(null);

  const input = useMemo(() => Object.fromEntries(KEYS.map((k) => [k, toNumber(values[k])])) as UnitEconomicsInput, [values]);
  const result = useMemo(() => calculateUnitEconomics(input), [input]);
  const product = products.find((p) => p.id === productId) ?? null;

  const pickProduct = (id: string) => {
    setProductId(id);
    setSaved(null);
    const p = products.find((x) => x.id === id);
    if (p) setValues((v) => ({ ...v, retailPrice: toText(p.retailPrice), costPrice: toText(p.costPrice), shippingCost: toText(p.shippingCost) }));
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2" data-testid="profit-calculator">
      <div>
        <label className="mb-3 block">
          <span className="mb-1 block text-[12px] text-muted-foreground">Товар (необязательно — подставит известные цены из источников)</span>
          <select value={productId} onChange={(e) => pickProduct(e.target.value)} className="h-9 w-full rounded-lg border bg-background px-2 text-[13px]">
            <option value="">— без товара —</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {KEYS.map((k) => (
            <label key={k} className="block">
              <span className="mb-1 block text-[12px] text-muted-foreground">{INPUT_LABELS[k]}</span>
              <Input
                inputMode="decimal"
                value={values[k]}
                placeholder="неизвестно"
                onChange={(e) => {
                  setSaved(null);
                  setValues((v) => ({ ...v, [k]: e.target.value }));
                }}
                className={cn("font-mono text-[13px]", values[k] === "" && "border-dashed")}
                data-testid={`calc-${k}`}
              />
            </label>
          ))}
        </div>
        <p className="mt-2 text-[11.5px] text-muted-foreground">Значения в USD; проценты — от розничной цены. Пустое поле = неизвестно.</p>
      </div>
      <div>
        <ResultTable r={result} />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() =>
              start(async () => setSaved(await callAction(() => saveCalculationAction({ productId: product?.id ?? null, title: product?.name ?? "ручной расчёт", input }))))
            }
          >
            {pending ? <LoaderCircle className="animate-spin" /> : <Save />} Сохранить расчёт
          </Button>
          {saved && <span className={cn("text-[12.5px]", saved.ok ? "text-brand" : "text-status-error")}>{saved.message}</span>}
        </div>
      </div>
    </div>
  );
}
