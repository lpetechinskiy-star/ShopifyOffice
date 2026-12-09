import type { Metadata } from "next";
import { DownloadLink } from "@/components/common/download-link";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Download } from "lucide-react";
import { getProfitData } from "@/lib/data/modules";
import { getSettings } from "@/server/settings";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/common/section";
import { EmptyState } from "@/components/common/empty-state";
import { ProfitCalculator } from "@/components/profit/calculator";
import { ProfitReportView } from "@/components/profit/profit-report";
import { SettingsForm } from "@/components/settings/settings-form";
import { financeFields } from "@/components/settings/field-sets";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Profit Analytics" };

async function ProfitContent() {
  await connection();
  const [{ products, reports }, finance] = await Promise.all([getProfitData(), getSettings("finance")]);
  return (
    <div className="space-y-4">
      <Section title="Калькулятор unit economics" description="Считается мгновенно тем же кодом, что и у агента Felix. Неизвестные значения не подставляются.">
        <ProfitCalculator
          products={products}
          defaults={{
            retailPrice: null,
            costPrice: null,
            shippingCost: null,
            cpa: finance.defaultCpa,
            paymentFeePercent: finance.paymentFeePercent,
            paymentFeeFixed: finance.paymentFeeFixed,
            platformFeePercent: finance.platformFeePercent,
            taxPercent: finance.taxPercent,
            otherCostPerOrder: finance.otherCostPerOrder,
          }}
        />
      </Section>
      <Section title="Финансовые допущения" description="Используются агентом и калькулятором по умолчанию. Укажите тарифы вашего тарифного плана и платёжной системы — приложение их не угадывает.">
        <SettingsForm
          group="finance"
          columns={3}
          fields={financeFields(finance)}
        />
      </Section>
      <h2 className="pt-2 text-[14px] font-semibold">Сохранённые расчёты</h2>
      {reports.length === 0 ? (
        <EmptyState title="Расчётов пока нет" description="Сохраните расчёт выше или поручите Felix посчитать товар на его странице." />
      ) : (
        reports.map((r) => (
          <div key={r.id}>
            {r.product && (
              <Link href={`/products/${r.product.id}`} className="mb-1 inline-block text-[12px] text-muted-foreground hover:text-foreground">
                {r.product.name} →
              </Link>
            )}
            <ProfitReportView data={r.data} title={r.title} createdAt={r.createdAt} />
          </div>
        ))
      )}
    </div>
  );
}

export default function ProfitPage() {
  return (
    <>
      <PageHeader
        eyebrow="Profit Analytics"
        title="Прибыль и unit economics"
        description="Все финансовые расчёты выполняются проверяемым TypeScript-кодом с тестами, а не языковой моделью."
        actions={
          <Button asChild variant="outline" size="sm">
            <DownloadLink href="/api/export/reports?kind=profit&format=csv"><Download /> CSV</DownloadLink>
          </Button>
        }
      />
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <ProfitContent />
      </Suspense>
    </>
  );
}
