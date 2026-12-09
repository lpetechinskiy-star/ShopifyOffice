import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { OfficeSection } from "@/components/office/office-section";
import { OfficeSkeleton } from "@/components/office/office-live";
import { SystemBar } from "@/components/overview/system-bar";

export default function OverviewPage() {
  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title="Command Center"
        description="Шесть AI-сотрудников, оркестратор и локальная база. Все цифры и состояния на этой странице — реальные данные из SQLite."
      />
      <Suspense fallback={<OfficeSkeleton />}>
        <OfficeSection variant="overview" />
      </Suspense>
      <SystemBar />
    </>
  );
}
