import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { OfficeSection } from "@/components/office/office-section";
import { OfficeSkeleton } from "@/components/office/office-live";
import { GettingStarted, Roadmap } from "@/components/common/roadmap";

export default function OverviewPage() {
  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title="Shopify AI Command Center"
        description="Ваш AI-офис: шесть специализированных агентов, общий координатор и единая локальная база. Всё, что вы видите в офисе, — реальное состояние системы."
      />
      <Suspense fallback={<OfficeSkeleton />}>
        <OfficeSection />
      </Suspense>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Roadmap />
        <GettingStarted />
      </div>
    </>
  );
}
