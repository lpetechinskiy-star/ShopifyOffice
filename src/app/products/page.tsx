import type { Metadata } from "next";
import { SourcedValue } from "@/components/common/sourced-value";
import { hostLabel } from "@/lib/domain/sourced";
import { DownloadLink } from "@/components/common/download-link";
import Link from "next/link";
import { Suspense } from "react";
import { Download, LayoutGrid, PackageSearch, Rows3, Search } from "lucide-react";
import { listProducts, type ProductListItem } from "@/lib/data/products";
import { PRODUCT_STATUSES, PRODUCT_STATUS_LABEL } from "@/lib/domain/product";
import { formatRelative } from "@/lib/format";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/common/empty-state";
import { FilterSelect, Section } from "@/components/common/section";
import { CsvImport } from "@/components/common/csv-import";
import { LaunchForm } from "@/components/agents/launch-form";
import { LevelBasis, ProductStatusBadge, ScoreDial } from "@/components/products/product-bits";
import { Button } from "@/components/ui/button";
import { ProductThumb } from "@/components/products/product-image";
import { ImagesButton } from "@/components/products/images-button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Поиск товаров" };

const SORT_OPTIONS = [
  { value: "score", label: "По оценке" },
  { value: "newest", label: "Сначала новые" },
  { value: "price", label: "По цене" },
  { value: "name", label: "По названию" },
];

function ProductCard({ p }: { p: ProductListItem }) {
  return (
    <Link href={`/products/${p.id}`} className="group flex flex-col rounded-xl border bg-card p-4 shadow-soft transition-colors hover:border-brand/40" data-testid="product-card">
      <div className="flex items-start gap-3">
        <ProductThumb src={p.thumb} fallback={<PackageSearch className="size-5 text-muted-foreground" strokeWidth={1.5} />} />
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-[14px] leading-snug font-semibold group-hover:underline">{p.name}</h3>
          <div className="mt-0.5 truncate text-[12px] text-muted-foreground">{p.category ?? "Категория не указана"}</div>
        </div>
        <ScoreDial score={p.score} />
      </div>
      {p.problem && <p className="mt-3 line-clamp-2 text-[12.5px] leading-relaxed text-foreground/80">{p.problem}</p>}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <LevelBasis label="Спрос" level={p.demand} basis={p.demandBasis} />
        <LevelBasis label="Конкуренция" level={p.competition} basis={p.competitionBasis} />
        <div>
          <div className="text-[11.5px] text-muted-foreground">Цена</div>
          <div className="text-[13px]">
            <SourcedValue amount={p.retailSource ? p.retailPrice : null} currency={p.currency} platform={p.retailSource ? hostLabel(p.retailSource.url) : null} date={p.retailSource?.retrievedAt} />
          </div>
        </div>
      </div>
      <div className="mt-auto flex items-center justify-between gap-2 pt-3">
        <ProductStatusBadge status={p.status} />
        <span className="text-[11.5px] text-muted-foreground">
          источников {p.sources} · {formatRelative(p.researchedAt)}
        </span>
      </div>
    </Link>
  );
}

function ProductTable({ products }: { products: ProductListItem[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-[900px] text-[13px]" data-testid="products-table">
        <thead className="border-b text-left text-[12px] text-muted-foreground">
          <tr>
            {["Товар", "Оценка", "Статус", "Спрос", "Конкуренция", "Цена", "Источники", "Поставщики", "Обновлён"].map((h) => (
              <th key={h} className="px-3 py-2.5 font-medium first:pl-4">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {products.map((p) => (
            <tr key={p.id} className="hover:bg-accent/40">
              <td className="max-w-[320px] py-2 pr-3 pl-4">
                <div className="flex items-center gap-3">
                  <ProductThumb src={p.thumb} fallback={<PackageSearch className="size-4 text-muted-foreground" strokeWidth={1.5} />} />
                  <div className="min-w-0">
                    <Link href={`/products/${p.id}`} className="block truncate font-medium hover:underline">{p.name}</Link>
                    <div className="truncate text-[12px] text-muted-foreground">{p.category ?? "—"}</div>
                  </div>
                </div>
              </td>
              <td className="px-3 font-mono tabular-nums">{p.score ?? "—"}</td>
              <td className="px-3"><ProductStatusBadge status={p.status} /></td>
              <td className="px-3"><LevelBasis label="" level={p.demand} basis={p.demandBasis} /></td>
              <td className="px-3"><LevelBasis label="" level={p.competition} basis={p.competitionBasis} /></td>
              <td className="px-3"><SourcedValue amount={p.retailSource ? p.retailPrice : null} currency={p.currency} platform={p.retailSource ? hostLabel(p.retailSource.url) : null} url={p.retailSource?.url} date={p.retailSource?.retrievedAt} /></td>
              <td className="px-3 font-mono tabular-nums">{p.sources}</td>
              <td className="px-3 font-mono tabular-nums">{p.suppliers}</td>
              <td className="px-3 whitespace-nowrap text-muted-foreground">{formatRelative(p.researchedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function ProductsContent({ searchParams }: { searchParams: PageProps<"/products">["searchParams"] }) {
  const sp = await searchParams;
  const pick = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const f = { status: pick("status"), q: pick("q")?.trim().slice(0, 100), sort: pick("sort") ?? "score", view: pick("view") ?? "cards" };
  const { products, counts } = await listProducts(f);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-1.5">
        <Link href={{ query: { ...f, status: undefined } }} className={cn("rounded-full border px-2.5 py-1 text-[12px]", !f.status ? "border-brand/50 bg-brand-soft" : "text-muted-foreground hover:text-foreground")}>
          Все <span className="font-mono">{total}</span>
        </Link>
        {PRODUCT_STATUSES.map((s) => (
          <Link key={s} href={{ query: { ...f, status: s } }} className={cn("rounded-full border px-2.5 py-1 text-[12px]", f.status === s ? "border-brand/50 bg-brand-soft" : "text-muted-foreground hover:text-foreground")}>
            {PRODUCT_STATUS_LABEL[s]} <span className="font-mono">{counts[s] ?? 0}</span>
          </Link>
        ))}
      </div>
      <form className="mb-4 flex flex-wrap items-center gap-2" role="search">
        <div className="relative">
          <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
          <Input name="q" defaultValue={f.q} placeholder="Название, категория, проблема" className="h-8 w-64 pl-8 text-[13px]" />
        </div>
        {f.status && <input type="hidden" name="status" value={f.status} />}
        <input type="hidden" name="view" value={f.view} />
        <FilterSelect name="sort" label="Сортировка" defaultValue={f.sort} options={SORT_OPTIONS} />
        <Button type="submit" size="sm" variant="secondary">Применить</Button>
        <div className="ml-auto flex rounded-lg border p-0.5">
          <Link href={{ query: { ...f, view: "cards" } }} aria-label="Карточки" className={cn("rounded-md p-1.5", f.view !== "table" ? "bg-accent text-foreground" : "text-muted-foreground")}>
            <LayoutGrid className="size-4" />
          </Link>
          <Link href={{ query: { ...f, view: "table" } }} aria-label="Таблица" className={cn("rounded-md p-1.5", f.view === "table" ? "bg-accent text-foreground" : "text-muted-foreground")}>
            <Rows3 className="size-4" />
          </Link>
        </div>
      </form>
      {products.length === 0 ? (
        <EmptyState
          icon={PackageSearch}
          title={total === 0 ? "Товаров пока нет" : "Ничего не найдено"}
          description={total === 0 ? "Запустите поиск ниже, создайте миссию на главной или импортируйте CSV. Товары появятся только из реальных результатов агентов или ваших данных." : "Измените фильтры или поисковый запрос."}
        />
      ) : f.view === "table" ? (
        <ProductTable products={products} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {products.map((p) => (
            <ProductCard key={p.id} p={p} />
          ))}
        </div>
      )}
    </>
  );
}

export default function ProductsPage({ searchParams }: PageProps<"/products">) {
  return (
    <>
      <PageHeader
        ambient
        eyebrow="Поиск товаров"
        title="Исследование товаров"
        description="Кандидаты от Mira и ваши импортированные товары. Оценка 0–100: 70% — критерии модели, 30% — подтверждающие источники; без источников не выше 60."
        actions={
          <>
            <ImagesButton label="Подтянуть картинки" />
            <Button asChild variant="outline" size="sm"><DownloadLink href="/api/export/products?format=csv"><Download /> CSV</DownloadLink></Button>
            <Button asChild variant="outline" size="sm"><DownloadLink href="/api/export/products?format=json"><Download /> JSON</DownloadLink></Button>
          </>
        }
      />
      <div className="mb-5 grid gap-3 lg:grid-cols-2">
        <Section title="Найти товары" description="Mira ищет кандидатов: в вашем SearXNG (если настроен) и на страницах по ссылкам. Без источников результат — гипотеза.">
          <LaunchForm agentId="product-hunter" textPlaceholder="Например: товары для ухода за собаками" submitLabel="Искать" />
        </Section>
        <Section title="Импорт CSV" description="Свой список товаров. Данные помечаются как «CSV, не проверено».">
          <CsvImport kind="products" columns="name, category, problem, description, price, cost, url" />
        </Section>
      </div>
      <Suspense fallback={<Skeleton className="h-80 rounded-xl" />}>
        <ProductsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}
