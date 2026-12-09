import Link from "next/link";
import { z } from "zod";
import { Section } from "@/components/common/section";
import { Badge } from "@/components/ui/badge";
import { BASIS_LABEL, LEVEL_LABEL } from "@/lib/domain/product";

const ReportData = z
  .object({
    executiveSummary: z.string().nullable().catch(null),
    products: z.array(z.object({ id: z.string(), name: z.string(), score: z.number().nullable(), demand: z.string(), demandBasis: z.string(), retailPrice: z.number().nullable() })).catch([]),
    suppliers: z.array(z.object({ id: z.string(), name: z.string(), unitPrice: z.number().nullable(), reliability: z.string() })).catch([]),
    concepts: z.array(z.object({ id: z.string(), title: z.string() })).catch([]),
    approvals: z.array(z.object({ id: z.string(), title: z.string(), status: z.string() })).catch([]),
    sources: z.object({ accessible: z.number(), blocked: z.number(), failed: z.number() }).catch({ accessible: 0, blocked: 0, failed: 0 }),
  })
  .partial();

/** Final report of a mission, rendered from the stored JSON (all values come from SQLite). */
export function WorkflowReport({ data, summary }: { data: unknown; summary: string }) {
  const parsed = ReportData.safeParse(data);
  const d = parsed.success ? parsed.data : {};
  return (
    <Section title="Итоговый отчёт" description={summary} className="border-brand/25" id="report">
      {d.executiveSummary ? (
        <p className="mb-4 rounded-lg bg-background/60 p-3 text-[13px] leading-relaxed whitespace-pre-line">{d.executiveSummary}</p>
      ) : (
        <p className="mb-4 text-[12.5px] text-muted-foreground">Текстовая сводка модели не сформирована — ниже только данные из базы.</p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <div className="mb-1.5 text-[12px] text-muted-foreground">Товары</div>
          {d.products?.length ? (
            <ul className="space-y-1.5">
              {d.products.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 text-[13px]">
                  <Link href={`/products/${p.id}`} className="truncate hover:underline">{p.name}</Link>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <Badge variant="outline">спрос: {LEVEL_LABEL[p.demand] ?? p.demand} · {BASIS_LABEL[p.demandBasis] ?? p.demandBasis}</Badge>
                    <span className="font-mono text-[12px] tabular-nums">{p.score ?? "—"}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[12.5px] text-muted-foreground">Нет</p>
          )}
        </div>
        <div>
          <div className="mb-1.5 text-[12px] text-muted-foreground">Поставщики и реклама</div>
          <p className="text-[13px]">
            Поставщиков: <b className="font-medium">{d.suppliers?.length ?? 0}</b> · рекламных концепций: <b className="font-medium">{d.concepts?.length ?? 0}</b>
          </p>
          <p className="mt-1 text-[13px]">
            Источники: доступно {d.sources?.accessible ?? 0}, ограничено {d.sources?.blocked ?? 0}, ошибок {d.sources?.failed ?? 0}
          </p>
          {d.approvals?.some((a) => a.status === "pending") && (
            <Link href="/approvals" className="mt-2 inline-block text-[13px] text-status-approval underline underline-offset-2">
              Есть действия, ожидающие вашего подтверждения
            </Link>
          )}
        </div>
      </div>
    </Section>
  );
}
