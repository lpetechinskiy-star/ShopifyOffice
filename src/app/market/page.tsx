import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Globe2 } from "lucide-react";
import { getReports } from "@/lib/data/modules";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/common/section";
import { EmptyState } from "@/components/common/empty-state";
import { LaunchForm } from "@/components/agents/launch-form";
import { MarketReportView } from "@/components/reports/market-report";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Market Intelligence" };

async function MarketContent() {
  const { reports, products } = await getReports("market");
  return (
    <>
      <Section className="mb-5" title="Новый анализ рынка" description="Theo читает доступные страницы (ваши ссылки, результаты SearXNG) и отделяет факты от оценок. Закрытые страницы, CAPTCHA и запреты robots.txt не обходятся.">
        <LaunchForm agentId="market-analyst" productOptions={products} textLabel="или ниша / товар" textPlaceholder="Например: posture corrector for office workers" submitLabel="Анализировать рынок" />
      </Section>
      {reports.length === 0 ? (
        <EmptyState icon={Globe2} title="Отчётов по рынку пока нет" description="Запустите анализ выше или поручите его из карточки товара. Отчёт появится здесь после выполнения задачи worker-ом." />
      ) : (
        <div className="space-y-4" data-testid="market-reports">
          {reports.map((r, i) => (
            <Section
              key={r.id}
              title={r.product ? <Link href={`/products/${r.product.id}`} className="hover:underline">{r.title}</Link> : r.title}
              description={formatDateTime(r.createdAt)}
              actions={r.taskId ? <Link href={`/tasks/${r.taskId}`} className="text-[12.5px] underline underline-offset-2">Задача и источники</Link> : undefined}
            >
              {r.summary && <p className="mb-3 text-[13.5px] leading-relaxed">{r.summary}</p>}
              {i === 0 ? (
                <MarketReportView data={r.data} />
              ) : (
                <details>
                  <summary className="cursor-pointer text-[12.5px] text-muted-foreground">Показать отчёт</summary>
                  <div className="mt-3"><MarketReportView data={r.data} /></div>
                </details>
              )}
            </Section>
          ))}
        </div>
      )}
    </>
  );
}

export default function MarketPage() {
  return (
    <>
      <PageHeader ambient eyebrow="Market Intelligence" title="Анализ рынка США" description="Спрос, конкуренты, цены, жалобы и насыщенность ниши. У каждого вывода — основание: факт из источника, оценка или гипотеза." />
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <MarketContent />
      </Suspense>
    </>
  );
}
