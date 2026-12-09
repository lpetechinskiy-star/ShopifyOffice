import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Megaphone } from "lucide-react";
import { getAdConcepts } from "@/lib/data/modules";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/common/section";
import { EmptyState } from "@/components/common/empty-state";
import { LaunchForm } from "@/components/agents/launch-form";
import { CopyButton } from "@/components/common/copy-button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Advertising" };

const PLATFORM_LABEL: Record<string, string> = { tiktok: "TikTok", meta: "Meta Ads", instagram: "Instagram", youtube: "YouTube Shorts", ugc: "UGC" };

async function AdsContent() {
  const { concepts, products } = await getAdConcepts();
  const groups = new Map<string, { id: string | null; name: string; items: typeof concepts }>();
  for (const c of concepts) {
    const key = c.product?.id ?? "none";
    if (!groups.has(key)) groups.set(key, { id: c.product?.id ?? null, name: c.product?.name ?? "Без товара", items: [] });
    groups.get(key)!.items.push(c);
  }
  return (
    <>
      <Section className="mb-5" title="Новые концепции" description="Luna опирается на последний отчёт по рынку для выбранного товара. Если отчёта нет — всё, кроме описания товара, помечается как гипотеза.">
        {products.length ? (
          <LaunchForm agentId="ad-strategist" productOptions={products} showText={false} showUrls={false} submitLabel="Подготовить концепции" />
        ) : (
          <p className="text-[13px] text-muted-foreground">
            Сначала нужен товар в базе — найдите его в <Link href="/products" className="underline underline-offset-2">Product Research</Link> или импортируйте CSV.
          </p>
        )}
      </Section>
      {concepts.length === 0 ? (
        <EmptyState icon={Megaphone} title="Концепций пока нет" description="Реклама никогда не запускается автоматически: здесь только сценарии и тексты для вашей проверки." />
      ) : (
        <div className="space-y-4" data-testid="ad-concepts">
          {[...groups.values()].map((g) => (
            <Section key={g.id ?? "none"} title={g.id ? <Link href={`/products/${g.id}`} className="hover:underline">{g.name}</Link> : g.name} description={`Концепций: ${g.items.length} · сравните подходы и риски`}>
              <div className="grid gap-3 xl:grid-cols-2">
                {g.items.map((c) => (
                  <article key={c.id} className="rounded-lg border bg-background/40 p-3.5 text-[13px]" data-testid="ad-concept">
                    <header className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-[14px] font-semibold">{c.title}</h3>
                        <div className="text-[11.5px] text-muted-foreground">{formatDateTime(c.createdAt.toISOString())}</div>
                      </div>
                      <Badge variant="outline">{PLATFORM_LABEL[c.platform] ?? c.platform}</Badge>
                    </header>
                    <div className="mt-3 rounded-md bg-brand-soft px-3 py-2">
                      <div className="text-[11.5px] text-muted-foreground">Hook · первые секунды</div>
                      <p className="font-medium">{c.hook}</p>
                    </div>
                    <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                      {(
                        [
                          ["Аудитория", c.audience],
                          ["Проблема", c.problem],
                          ["Решение", c.solution],
                          ["Демонстрация", c.demo],
                          ["CTA", c.cta],
                          ["Почему может сработать", c.rationale],
                        ] as const
                      ).map(([k, v]) => (
                        <div key={k}>
                          <dt className="text-[11.5px] text-muted-foreground">{k}</dt>
                          <dd className="leading-snug">{v}</dd>
                        </div>
                      ))}
                    </dl>
                    <details className="mt-3">
                      <summary className="cursor-pointer text-[12.5px] text-muted-foreground">Сценарий ({c.script.length} сцен) и текст объявления</summary>
                      <ol className="mt-2 list-decimal space-y-1 pl-5">
                        {c.script.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ol>
                      {c.adCopy && (
                        <div className="mt-2 rounded-md border bg-background/60 p-2.5">
                          <div className="mb-1 flex items-center justify-between text-[11.5px] text-muted-foreground">
                            Текст объявления <CopyButton text={c.adCopy} />
                          </div>
                          <p className="whitespace-pre-wrap">{c.adCopy}</p>
                        </div>
                      )}
                    </details>
                    {c.risks.length > 0 && (
                      <div className="mt-3 text-[12.5px]">
                        <span className="text-status-approval">Риски: </span>
                        {c.risks.join("; ")}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </Section>
          ))}
        </div>
      )}
    </>
  );
}

export default function AdvertisingPage() {
  return (
    <>
      <PageHeader eyebrow="Advertising" title="Рекламные концепции" description="Hooks, сценарии коротких видео и тексты для TikTok и Meta Ads. Рекламные кабинеты не подключены — ничего не публикуется и не запускается." />
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <AdsContent />
      </Suspense>
    </>
  );
}
