import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { OfficeSection } from "@/components/office/office-section";
import { OfficeSkeleton } from "@/components/office/office-live";
import { SystemBar } from "@/components/overview/system-bar";

export const metadata: Metadata = { title: "AI Office" };

export default function OfficePage() {
  return (
    <>
      <PageHeader
        ambient
        eyebrow="AI Office"
        title="Виртуальный офис"
        description="Анимация включается только при реальной активной задаче. Нажмите на сотрудника, чтобы открыть его страницу."
      />
      <Suspense fallback={<OfficeSkeleton />}>
        <OfficeSection />
      </Suspense>
      <SystemBar />
    </>
  );
}
