import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ExternalLink, ImageOff } from "lucide-react";
import { getProductDetail } from "@/lib/data/products";
import { ProductGallery } from "@/components/products/product-image";
import { ImagesButton } from "@/components/products/images-button";
import { CRITERIA, CRITERION_LABEL } from "@/lib/domain/scoring";
import { RELIABILITY_LABEL } from "@/lib/domain/product";
import { formatDateTime } from "@/lib/format";
import { Field, Section } from "@/components/common/section";
import { FactsList, SourcesList } from "@/components/common/sources-list";
import { EmptyState } from "@/components/common/empty-state";
import { LiveRefresh } from "@/components/common/live-refresh";
import { LaunchForm } from "@/components/agents/launch-form";
import { LevelBasis, Price, ScoreDial } from "@/components/products/product-bits";
import { ProductStatusControl } from "@/components/products/status-control";
import { MarketReportView } from "@/components/reports/market-report";
import { ProfitReportView } from "@/components/profit/profit-report";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Товар" };

function List({ items, empty }: { items: string[]; empty: string }) {
  if (!items.length) return <p className="text-[12.5px] text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-1 text-[13px]">
      {items.map((x, i) => (
        <li key={i} className="flex gap-2">
          <span className="mt-[7px] size-1 shrink-0 rounded-full bg-muted-foreground" />
          {x}
        </li>
      ))}
    </ul>
  );
}

async function ProductContent({ params }: { params: PageProps<"/products/[id]">["params"] }) {
  const { id } = await params;
  const d = await getProductDetail(id);
  if (!d) notFound();
  const p = d.product;
  const market = d.reports.find((r) => r.kind === "market");
  const profit = d.reports.find((r) => r.kind === "profit");
  const store = d.reports.find((r) => r.kind === "store");

  return (
    <>
      <LiveRefresh active={d.activeTasks.length > 0} intervalMs={5000} />
      <Link href="/products" className="mb-3 inline-flex items-center gap-1 text-[12.5px] text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> Все товары
      </Link>
      <header className="mb-5 flex flex-wrap items-start gap-4">
        <ScoreDial score={p.score} size={60} />
        <div className="min-w-0 flex-1">
          <div className="text-[12px] text-muted-foreground">{p.category ?? "Категория не указана"}</div>
          <h1 className="text-xl font-semibold tracking-tight text-balance">{p.name}</h1>
          {p.description && <p className="mt-1 max-w-3xl text-[13px] text-muted-foreground">{p.description}</p>}
          <div className="mt-3">
            <ProductStatusControl id={p.id} status={p.status} />
          </div>
        </div>
      </header>

      {d.activeTasks.length > 0 && (
        <div className="mb-4 rounded-lg border border-status-working/30 bg-status-working/8 px-3 py-2 text-[12.5px]">
          В работе:{" "}
          {d.activeTasks.map((t, i) => (
            <span key={t.id}>
              {i > 0 && ", "}
              <Link href={`/tasks/${t.id}`} className="underline underline-offset-2">{t.title}</Link>
            </span>
          ))}
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <Section title="Обоснование оценки" description={p.scoreRationale || "Оценка не рассчитывалась."}>
            {d.breakdown ? (
              <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_200px]">
                <ul className="space-y-2" data-testid="score-breakdown">
                  {CRITERIA.map((c) => {
                    const v = d.breakdown!.criteria[c] ?? 0;
                    return (
                      <li key={c} className="grid grid-cols-[150px_minmax(0,1fr)_28px] items-center gap-3 text-[13px]">
                        <span className="text-muted-foreground">{CRITERION_LABEL[c]}</span>
                        <div className="flex gap-1">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <span key={n} className={n <= v ? "h-1.5 flex-1 rounded-full bg-brand" : "h-1.5 flex-1 rounded-full bg-muted"} />
                          ))}
                        </div>
                        <span className="font-mono text-[12px] tabular-nums">{v}/5</span>
                      </li>
                    );
                  })}
                </ul>
                <dl className="space-y-2 rounded-lg bg-background/60 p-3 text-[12.5px]">
                  <div className="flex justify-between"><dt className="text-muted-foreground">Критерии</dt><dd className="font-mono">{d.breakdown.criteriaPoints}/70</dd></div>
                  <div className="flex justify-between"><dt className="text-muted-foreground">Источники ({d.breakdown.sources})</dt><dd className="font-mono">{d.breakdown.evidencePoints}/30</dd></div>
                  <div className="flex justify-between border-t pt-2 font-medium"><dt>Итого</dt><dd className="font-mono">{d.breakdown.total}</dd></div>
                  {d.breakdown.capped && <p className="text-status-approval">Ограничено 60: нет подтверждающих источников.</p>}
                </dl>
              </div>
            ) : (
              <p className="text-[12.5px] text-muted-foreground">Запустите исследование, чтобы получить оценку.</p>
            )}
          </Section>

          <Section title="Рынок">
            <div className="grid gap-4 sm:grid-cols-3">
              <LevelBasis label="Спрос" level={p.demand} basis={p.demandBasis} />
              <LevelBasis label="Конкуренция" level={p.competition} basis={p.competitionBasis} />
              <div>
                <div className="text-[11.5px] text-muted-foreground">Розничная цена</div>
                <div className="text-[13px]">
                  <Price value={p.retailPrice} currency={p.currency} />
                  {d.retailSource && (
                    <a href={d.retailSource.url} target="_blank" rel="noreferrer noopener" className="ml-1.5 text-[11.5px] text-muted-foreground underline underline-offset-2">
                      источник
                    </a>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <div><div className="mb-1 text-[12px] text-muted-foreground">Проблема и аудитория</div><p className="text-[13px]">{p.problem ?? "—"}</p><p className="mt-1 text-[12.5px] text-muted-foreground">{p.audience ?? ""}</p></div>
              <div><div className="mb-1 text-[12px] text-muted-foreground">Преимущества</div><List items={d.advantages} empty="Нет данных" /></div>
              <div><div className="mb-1 text-[12px] text-muted-foreground">Риски</div><List items={d.risks} empty="Нет данных" /></div>
            </div>
            {d.competitors.length > 0 && (
              <div className="mt-4"><div className="mb-1 text-[12px] text-muted-foreground">Конкуренты</div><List items={d.competitors} empty="" /></div>
            )}
            {market && (
              <details className="mt-4">
                <summary className="cursor-pointer text-[12.5px] text-muted-foreground">Отчёт Theo · {formatDateTime(market.createdAt.toISOString())}</summary>
                <p className="mt-2 text-[13px]">{market.summary}</p>
                <div className="mt-3"><MarketReportView data={market.data} /></div>
              </details>
            )}
          </Section>

          <Section title="Поставщики" description="Ни один поставщик не считается проверенным, пока вы сами не связались с ним.">
            {p.suppliers.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-[13px]">
                  <thead className="text-left text-[12px] text-muted-foreground">
                    <tr><th className="py-1.5 font-medium">Поставщик</th><th className="font-medium">Цена</th><th className="font-medium">Доставка</th><th className="font-medium">MOQ</th><th className="font-medium">Надёжность</th></tr>
                  </thead>
                  <tbody className="divide-y">
                    {p.suppliers.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2">
                          {s.url ? <a href={s.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 hover:underline">{s.name}<ExternalLink className="size-3" /></a> : s.name}
                          <div className="text-[11.5px] text-muted-foreground">{s.method}</div>
                        </td>
                        <td><Price value={s.unitPrice} currency={s.currency} missing="—" /></td>
                        <td>{s.shippingDaysMin !== null ? `${s.shippingDaysMin}–${s.shippingDaysMax ?? "?"} дн.` : "—"}</td>
                        <td className="font-mono">{s.moq ?? "—"}</td>
                        <td><Badge variant="outline">{RELIABILITY_LABEL[s.reliability] ?? s.reliability}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState compact title="Поставщиков пока нет" />
            )}
          </Section>

          {profit && <ProfitReportView data={profit.data} title={profit.title} createdAt={profit.createdAt.toISOString()} />}

          <Section title="Рекламные концепции">
            {p.adConcepts.length ? (
              <div className="grid gap-3 md:grid-cols-2">
                {p.adConcepts.map((c) => (
                  <div key={c.id} className="rounded-lg border bg-background/40 p-3 text-[13px]">
                    <div className="flex items-center justify-between gap-2"><span className="font-medium">{c.title}</span><Badge variant="outline">{c.platform}</Badge></div>
                    <p className="mt-1.5"><span className="text-muted-foreground">Hook: </span>{c.hook}</p>
                    <p className="mt-1 text-[12.5px] text-muted-foreground">{c.rationale}</p>
                    <Link href="/advertising" className="mt-1.5 inline-block text-[12px] underline underline-offset-2">Сценарий и тексты</Link>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState compact title="Концепций пока нет" />
            )}
          </Section>

          {store && (
            <Section title={store.title} description={store.summary}>
              <Link href="/store" className="text-[12.5px] underline underline-offset-2">Открыть материалы магазина</Link>
            </Section>
          )}

          <Section title="Факты, оценки и гипотезы"><FactsList facts={p.facts} /></Section>
          <Section title="Источники"><SourcesList sources={p.sources} /></Section>
        </div>

        <div className="space-y-4">
          <Section
            title="Фото"
            description={d.pictures.length ? "Снимки со страниц товара и поставщиков; картинки не генерируются." : undefined}
            actions={d.pictures.length ? <ImagesButton productId={p.id} label="Найти ещё" /> : undefined}
          >
            {d.pictures.length ? (
              <ProductGallery pictures={d.pictures} name={p.name} />
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-4 py-8 text-center" data-testid="no-pictures">
                <ImageOff className="size-6 text-muted-foreground" strokeWidth={1.5} />
                <p className="text-[12.5px] text-muted-foreground">
                  Картинок пока нет. Агент возьмёт главное фото со страниц товара или поставщика, а если их нет — найдёт через поиск картинок.
                </p>
                <ImagesButton productId={p.id} label="Найти картинки" variant="secondary" />
              </div>
            )}
          </Section>
          <Section title="Поручить агентам" description="Задачи по этому товару. Результаты появятся на этой странице.">
            <div className="space-y-3">
              {(
                [
                  ["market-analyst", "Анализ рынка"],
                  ["supplier-manager", "Найти поставщиков"],
                  ["ad-strategist", "Рекламные концепции"],
                  ["profit-analyst", "Рассчитать юнит-экономику"],
                  ["store-manager", "Материалы для магазина"],
                ] as const
              ).map(([agent, label]) => (
                <LaunchForm key={agent} agentId={agent} productIds={[p.id]} showText={false} showUrls={false} submitLabel={label} />
              ))}
            </div>
          </Section>
          <Section title="Сведения">
            <dl className="grid grid-cols-2 gap-3">
              <Field label="Исследован">{formatDateTime(p.researchedAt.toISOString())}</Field>
              <Field label="Закупка"><Price value={p.costPrice} currency={p.currency} /></Field>
              <Field label="Источник">{p.task ? <Link href={`/tasks/${p.task.id}`} className="underline underline-offset-2">задача</Link> : "импорт / вручную"}</Field>
              <Field label="Факты">{p.facts.length}</Field>
            </dl>
          </Section>
        </div>
      </div>
    </>
  );
}

export default function ProductPage({ params }: PageProps<"/products/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-[480px] rounded-xl" />}>
      <ProductContent params={params} />
    </Suspense>
  );
}

