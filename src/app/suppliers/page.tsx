import type { Metadata } from "next";
import { DownloadLink } from "@/components/common/download-link";
import Link from "next/link";
import { Suspense } from "react";
import { Download, ExternalLink, Truck } from "lucide-react";
import { getSuppliersData } from "@/lib/data/modules";
import { RELIABILITY_LABEL } from "@/lib/domain/product";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/common/section";
import { EmptyState } from "@/components/common/empty-state";
import { CsvImport } from "@/components/common/csv-import";
import { LaunchForm } from "@/components/agents/launch-form";
import { SourcedValue } from "@/components/common/sourced-value";
import { hostLabel, PRICE_BASIS_LABEL } from "@/lib/domain/sourced";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Поставщики" };

const VERIFICATION_LABEL: Record<string, string> = { not_verified: "Не проверен", contacted: "Связались", verified_by_user: "Проверен вами", rejected: "Отклонён" };

async function SuppliersContent() {
  const { suppliers, products } = await getSuppliersData();
  const groups = new Map<string, { name: string; id: string | null; items: typeof suppliers }>();
  for (const s of suppliers) {
    const key = s.product?.id ?? "none";
    if (!groups.has(key)) groups.set(key, { name: s.product?.name ?? "Без привязки к товару", id: s.product?.id ?? null, items: [] });
    groups.get(key)!.items.push(s);
  }
  return (
    <>
      <div className="mb-5 grid gap-3 lg:grid-cols-2">
        <Section title="Найти поставщиков" description="Kai изучает доступные страницы поставщиков (по ссылкам или через ваш SearXNG). Письма только готовятся: отправить их можете лишь вы, в разделе «Ждут решения».">
          <LaunchForm agentId="supplier-manager" productOptions={products} textLabel="или название товара" textPlaceholder="По-английски, например: self-cleaning pet brush" submitLabel="Искать поставщиков" />
        </Section>
        <Section title="Импорт CSV" description="Ваши прайсы и контакты. Данные помечаются как «CSV, не проверено».">
          <CsvImport kind="suppliers" columns="name, product, url, unit_price, shipping_cost, moq, shipping_days_min, shipping_days_max" />
        </Section>
      </div>
      {suppliers.length === 0 ? (
        <EmptyState icon={Truck} title="Поставщиков пока нет" description="Поставщик сохраняется только если у него есть доступная страница-источник или вы импортировали его из CSV." />
      ) : (
        <div className="space-y-4">
          {[...groups.values()].map((g) => (
            <Section key={g.id ?? "none"} title={g.id ? <Link href={`/products/${g.id}`} className="hover:underline">{g.name}</Link> : g.name} description={`Сравнение: ${g.items.length} поставщ. · отсортировано по цене`}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-[13px]" data-testid="suppliers-table">
                  <thead className="text-left text-[12px] text-muted-foreground">
                    <tr>
                      {["Поставщик", "Цена", "Доставка", "Срок", "MOQ", "Надёжность", "Проверка", "Подтверждено источником", "Риски"].map((h) => (
                        <th key={h} className="py-1.5 pr-3 font-medium">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y align-top">
                    {g.items.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2 pr-3">
                          {s.url ? (
                            <a href={s.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-medium hover:underline">
                              {s.name}
                              <ExternalLink className="size-3" />
                            </a>
                          ) : (
                            <span className="font-medium">{s.name}</span>
                          )}
                          <div className="text-[11.5px] text-muted-foreground">
                            {s.method === "csv_import" ? "CSV" : s.priceBasis ? (PRICE_BASIS_LABEL[s.priceBasis] ?? s.priceBasis) : "страница"} {s.source && `· ${formatDateTime(s.source.retrievedAt.toISOString())}`}
                          </div>
                        </td>
                        <td className="pr-3 py-2">
                          <SourcedValue amount={s.unitPrice} currency={s.currency} platform={s.platform ?? (s.url ? hostLabel(s.url) : null)} url={s.url} date={s.priceCheckedAt ?? s.source?.retrievedAt ?? s.createdAt} note={s.priceNote} refresh={s.product ? { productId: s.product.id, agentId: "supplier-manager" } : undefined} />
                        </td>
                        <td className="pr-3 py-2">
                          <SourcedValue amount={s.shippingCost} currency={s.currency} platform={s.platform ?? (s.url ? hostLabel(s.url) : null)} url={s.url} date={s.priceCheckedAt ?? s.source?.retrievedAt ?? s.createdAt} />
                        </td>
                        <td className="pr-3 py-2 whitespace-nowrap">{s.shippingDaysMin !== null ? `${s.shippingDaysMin}–${s.shippingDaysMax ?? "?"} дн.` : "—"}</td>
                        <td className="pr-3 py-2 font-mono">{s.moq ?? "—"}</td>
                        <td className="pr-3 py-2"><Badge variant="outline">{RELIABILITY_LABEL[s.reliability] ?? s.reliability}</Badge></td>
                        <td className="pr-3 py-2"><Badge variant={s.verification === "verified_by_user" ? "brand" : "warning"}>{VERIFICATION_LABEL[s.verification] ?? s.verification}</Badge></td>
                        <td className="max-w-[220px] pr-3 py-2 text-[12.5px]">
                          {s.verifiedFacts.length ? s.verifiedFacts.slice(0, 3).join("; ") : <span className="text-muted-foreground">—</span>}
                          {s.unverifiedFacts.length > 0 && <div className="mt-1 text-[11.5px] text-status-approval">Не подтверждено: {s.unverifiedFacts.slice(0, 2).join("; ")}</div>}
                        </td>
                        <td className="max-w-[200px] py-2 text-[12.5px] text-muted-foreground">{s.risks.slice(0, 3).join("; ") || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          ))}
        </div>
      )}
    </>
  );
}

export default function SuppliersPage() {
  return (
    <>
      <PageHeader
        eyebrow="Поставщики"
        title="Поставщики"
        description="Предварительная проверка по открытым данным. Ни один поставщик не считается надёжным без вашей проверки; никаких покупок и передачи личных или платёжных данных."
        actions={
          <Button asChild variant="outline" size="sm">
            <DownloadLink href="/api/export/suppliers?format=csv"><Download /> CSV</DownloadLink>
          </Button>
        }
      />
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <SuppliersContent />
      </Suspense>
    </>
  );
}
