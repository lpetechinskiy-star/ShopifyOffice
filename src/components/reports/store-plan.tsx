import { z } from "zod";

const Plan = z.object({
  productTitle: z.string().catch(""),
  shortDescription: z.string().catch(""),
  bullets: z.array(z.string()).catch([]),
  pageSections: z.array(z.object({ heading: z.string(), content: z.string() })).catch([]),
  faq: z.array(z.object({ q: z.string(), a: z.string() })).catch([]),
  trustElements: z.array(z.string()).catch([]),
  launchChecklist: z.array(z.object({ item: z.string(), why: z.string() })).catch([]),
  conversionRecommendations: z.array(z.string()).catch([]),
  contentWarnings: z.array(z.string()).catch([]),
  storeObservations: z.array(z.string()).catch([]),
});

export function StorePlanView({ data }: { data: unknown }) {
  const r = Plan.safeParse(data);
  if (!r.success) return <p className="text-[12.5px] text-muted-foreground">Отчёт в неизвестном формате.</p>;
  const p = r.data;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-3">
        <div className="rounded-lg bg-background/50 p-3">
          <div className="text-[12px] text-muted-foreground">Карточка товара (черновик, English)</div>
          <h4 className="mt-1 text-[15px] font-semibold">{p.productTitle}</h4>
          <p className="mt-1 text-[13px] leading-relaxed">{p.shortDescription}</p>
          <ul className="mt-2 space-y-0.5 text-[13px]">
            {p.bullets.map((b, i) => (
              <li key={i}>✓ {b}</li>
            ))}
          </ul>
        </div>
        {p.pageSections.map((s, i) => (
          <div key={i}>
            <div className="text-[13px] font-medium">{s.heading}</div>
            <p className="text-[12.5px] leading-relaxed text-muted-foreground">{s.content}</p>
          </div>
        ))}
        {p.faq.length > 0 && (
          <div>
            <div className="mb-1 text-[12px] text-muted-foreground">FAQ</div>
            {p.faq.map((f, i) => (
              <details key={i} className="border-b py-1.5 text-[13px]">
                <summary className="cursor-pointer">{f.q}</summary>
                <p className="mt-1 text-[12.5px] text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        )}
      </div>
      <div className="space-y-4">
        <div>
          <div className="mb-1 text-[12px] text-muted-foreground">Чек-лист запуска</div>
          <ul className="space-y-1.5" data-testid="launch-checklist">
            {p.launchChecklist.map((c, i) => (
              <li key={i} className="flex gap-2 text-[13px]">
                <input type="checkbox" className="mt-1 size-3.5 accent-[var(--brand)]" aria-label={c.item} />
                <span>
                  {c.item}
                  <span className="block text-[12px] text-muted-foreground">{c.why}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[11.5px] text-muted-foreground">Отметки не сохраняются — это рабочий список.</p>
        </div>
        {[
          ["Рекомендации по конверсии", p.conversionRecommendations],
          ["Элементы доверия", p.trustElements],
          ["Наблюдения по магазину", p.storeObservations],
          ["Предупреждения по контенту", p.contentWarnings],
        ].map(([title, items]) =>
          (items as string[]).length ? (
            <div key={title as string}>
              <div className="mb-1 text-[12px] text-muted-foreground">{title as string}</div>
              <ul className="space-y-1 text-[13px]">
                {(items as string[]).map((x, i) => (
                  <li key={i}>• {x}</li>
                ))}
              </ul>
            </div>
          ) : null,
        )}
      </div>
    </div>
  );
}
