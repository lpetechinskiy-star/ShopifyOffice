"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DayBucket } from "@/lib/data/statistics";

const SERIES = [
  { key: "completed", label: "Выполнено", color: "var(--status-working)" },
  { key: "failed", label: "Ошибка", color: "var(--status-error)" },
  { key: "cancelled", label: "Отменено", color: "var(--status-idle)" },
] as const;

function TooltipBody({ active, payload, label }: { active?: boolean; payload?: { dataKey?: unknown; value?: unknown }[]; label?: unknown }) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s, p) => s + Number(p.value ?? 0), 0);
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-[12.5px] shadow-lg">
      <div className="mb-1 font-medium">{String(label)}</div>
      {SERIES.map((s) => {
        const v = payload.find((p) => p.dataKey === s.key)?.value ?? 0;
        return (
          <div key={s.key} className="flex items-center justify-between gap-6">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span className="size-2 rounded-sm" style={{ background: s.color }} />
              {s.label}
            </span>
            <span className="font-mono tabular-nums">{String(v)}</span>
          </div>
        );
      })}
      <div className="mt-1 flex justify-between border-t pt-1 text-muted-foreground">
        <span>Всего</span>
        <span className="font-mono tabular-nums">{total}</span>
      </div>
    </div>
  );
}

/** Finished tasks per day, stacked by outcome. */
export function DailyChart({ data }: { data: DayBucket[] }) {
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-4 text-[12px] text-muted-foreground" aria-hidden>
        {SERIES.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
      <div className="h-56" role="img" aria-label="Завершённые задачи по дням: выполнено, ошибка, отменено. Таблица значений ниже.">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, left: -18, bottom: 0 }} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.6} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} interval="preserveStartEnd" minTickGap={12} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} width={40} />
            <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.35 }} content={<TooltipBody />} isAnimationActive={false} />
            {SERIES.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                stackId="t"
                fill={s.color}
                stroke="var(--card)"
                strokeWidth={1}
                radius={i === SERIES.length - 1 ? [4, 4, 0, 0] : 0}
                isAnimationActive={false}
                maxBarSize={28}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2">
        <summary className="cursor-pointer text-[12px] text-muted-foreground">Таблица значений</summary>
        <table className="mt-2 w-full text-[12.5px]">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="py-1 font-medium">День</th>
              {SERIES.map((s) => (
                <th key={s.key} className="py-1 text-right font-medium">{s.label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y font-mono tabular-nums">
            {data.map((d) => (
              <tr key={d.day}>
                <td className="py-1 font-sans">{d.label}</td>
                <td className="text-right">{d.completed}</td>
                <td className="text-right">{d.failed}</td>
                <td className="text-right">{d.cancelled}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
