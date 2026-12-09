import { z } from "zod";
import { BASIS_LABEL, LEVEL_LABEL } from "@/lib/domain/product";
import { Badge } from "@/components/ui/badge";
import { money } from "@/components/profit/money";

const Src = z.array(z.object({ ref: z.string(), url: z.string() })).catch([]);
const Assess = z.object({ level: z.string(), basis: z.string(), explanation: z.string(), sources: Src }).catch({ level: "unknown", basis: "hypothesis", explanation: "", sources: [] });
const RefText = z.object({ text: z.string(), basis: z.string().optional() });
const Market = z.object({
  demand: Assess,
  competition: Assess,
  saturation: Assess,
  competitors: z.array(z.object({ name: z.string(), url: z.string().nullable(), price: z.number().nullable().catch(null), priceSourceUrl: z.string().nullable().catch(null), strengths: z.array(z.string()), weaknesses: z.array(z.string()) })).catch([]),
  complaints: z.array(RefText).catch([]),
  trends: z.array(RefText).catch([]),
  adAngles: z.array(RefText).catch([]),
  audience: z.string().catch(""),
  opportunities: z.array(z.string()).catch([]),
  risks: z.array(z.string()).catch([]),
  entryDifficulty: z.string().catch("unknown"),
  sourcesAccessible: z.number().catch(0),
});

function Block({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <div className="mb-1 text-[12px] text-muted-foreground">{title}</div>
      {items.length ? (
        <ul className="space-y-1 text-[13px]">
          {items.map((x, i) => (
            <li key={i}>• {x}</li>
          ))}
        </ul>
      ) : (
        <p className="text-[12.5px] text-muted-foreground">Нет данных</p>
      )}
    </div>
  );
}

export function MarketReportView({ data }: { data: unknown }) {
  const r = Market.safeParse(data);
  if (!r.success) return <p className="text-[12.5px] text-muted-foreground">Отчёт в неизвестном формате.</p>;
  const m = r.data;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {(
          [
            ["Спрос", m.demand],
            ["Конкуренция", m.competition],
            ["Насыщенность", m.saturation],
          ] as const
        ).map(([label, a]) => (
          <div key={label} className="rounded-lg bg-background/50 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] text-muted-foreground">{label}</span>
              <Badge variant={a.basis === "fact" ? "brand" : a.basis === "estimate" ? "info" : "warning"}>{BASIS_LABEL[a.basis] ?? a.basis}</Badge>
            </div>
            <div className="mt-1 text-[14px] font-medium">{LEVEL_LABEL[a.level] ?? a.level}</div>
            <p className="mt-1 text-[12.5px] leading-snug text-muted-foreground">{a.explanation}</p>
            {a.sources.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1.5 text-[11.5px]">
                {a.sources.map((s) => (
                  <a key={s.ref} href={s.url} target="_blank" rel="noreferrer noopener" className="underline underline-offset-2">
                    {s.ref}
                  </a>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      {m.competitors.length > 0 && (
        <div>
          <div className="mb-1 text-[12px] text-muted-foreground">Конкуренты</div>
          <ul className="divide-y text-[13px]">
            {m.competitors.map((c, i) => (
              <li key={i} className="py-1.5">
                <div className="flex items-center justify-between gap-2">
                  {c.url ? <a href={c.url} target="_blank" rel="noreferrer noopener" className="font-medium hover:underline">{c.name}</a> : <span className="font-medium">{c.name}</span>}
                  <span className="font-mono text-[12px]">{c.price !== null ? money(c.price) : <span className="text-muted-foreground">цена неизвестна</span>}</span>
                </div>
                <div className="text-[12px] text-muted-foreground">
                  {c.strengths.length > 0 && `+ ${c.strengths.join("; ")}`} {c.weaknesses.length > 0 && ` − ${c.weaknesses.join("; ")}`}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <Block title="Частые жалобы покупателей" items={m.complaints.map((c) => c.text)} />
        <Block title="Тренды и сезонность" items={m.trends.map((t) => `${t.text}${t.basis ? ` (${BASIS_LABEL[t.basis] ?? t.basis})` : ""}`)} />
        <Block title="Рекламные углы конкурентов" items={m.adAngles.map((a) => a.text)} />
        <Block title="Возможности" items={m.opportunities} />
        <Block title="Риски" items={m.risks} />
        <div>
          <div className="mb-1 text-[12px] text-muted-foreground">Аудитория и сложность входа</div>
          <p className="text-[13px]">{m.audience || "—"}</p>
          <p className="mt-1 text-[12.5px] text-muted-foreground">Сложность выхода: {LEVEL_LABEL[m.entryDifficulty] ?? m.entryDifficulty} · доступных источников: {m.sourcesAccessible}</p>
        </div>
      </div>
    </div>
  );
}
