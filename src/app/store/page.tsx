import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Store, Unplug } from "lucide-react";
import { getReports } from "@/lib/data/modules";
import { formatDateTime } from "@/lib/format";
import { proposeStoreChangeAction } from "@/app/actions/tasks";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/common/section";
import { EmptyState } from "@/components/common/empty-state";
import { ActionButton } from "@/components/common/action-button";
import { LaunchForm } from "@/components/agents/launch-form";
import { StorePlanView } from "@/components/reports/store-plan";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Store Management" };

async function StoreContent() {
  const { reports, products } = await getReports("store");
  return (
    <>
      <div className="mb-5 grid gap-3 lg:grid-cols-[1.4fr_1fr]">
        <Section title="Подготовить материалы" description="Nora пишет черновик карточки товара, FAQ и чек-лист запуска. Если указать адрес вашего магазина, она прочитает его публичные страницы.">
          {products.length ? (
            <LaunchForm agentId="store-manager" productOptions={products} showText={false} showUrls={false} showStoreUrl submitLabel="Подготовить материалы" />
          ) : (
            <p className="text-[13px] text-muted-foreground">
              Сначала добавьте товар в <Link href="/products" className="underline underline-offset-2">Product Research</Link>.
            </p>
          )}
        </Section>
        <Section title="Shopify" description="Состояние интеграции">
          <div className="flex items-start gap-3 text-[13px]" data-testid="shopify-status">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"><Unplug className="size-4" /></span>
            <div>
              <div className="font-medium">Не подключён</div>
              <p className="mt-0.5 text-[12.5px] leading-snug text-muted-foreground">
                Приложение не имеет доступа к Shopify Admin API и не изменяет магазин. Черновик можно отправить в Approval Center — после одобрения вы применяете его вручную.
              </p>
            </div>
          </div>
        </Section>
      </div>
      {reports.length === 0 ? (
        <EmptyState icon={Store} title="Материалов пока нет" description="После выполнения задачи Store Manager здесь появятся карточка товара, FAQ, элементы доверия и чек-лист запуска." />
      ) : (
        <div className="space-y-4" data-testid="store-reports">
          {reports.map((r, i) => (
            <Section
              key={r.id}
              title={r.product ? <Link href={`/products/${r.product.id}`} className="hover:underline">{r.title}</Link> : r.title}
              description={formatDateTime(r.createdAt)}
              actions={
                <span className="flex flex-wrap items-center gap-2">
                  {r.taskId && <Link href={`/tasks/${r.taskId}`} className="text-[12.5px] underline underline-offset-2">Задача</Link>}
                  <ActionButton action={proposeStoreChangeAction.bind(null, r.id)} testId="propose-store-change">
                    В Approval Center
                  </ActionButton>
                </span>
              }
            >
              {i === 0 ? (
                <StorePlanView data={r.data} />
              ) : (
                <details>
                  <summary className="cursor-pointer text-[12.5px] text-muted-foreground">Показать материалы</summary>
                  <div className="mt-3"><StorePlanView data={r.data} /></div>
                </details>
              )}
            </Section>
          ))}
        </div>
      )}
    </>
  );
}

export default function StorePage() {
  return (
    <>
      <PageHeader eyebrow="Store Management" title="Управление магазином" description="Черновики карточек, FAQ, чек-лист запуска и рекомендации по конверсии. Любые изменения магазина — только через Approval Center и вручную." />
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <StoreContent />
      </Suspense>
    </>
  );
}
