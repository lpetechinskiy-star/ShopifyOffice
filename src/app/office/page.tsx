import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { OfficeSection } from "@/components/office/office-section";
import { preload } from "react-dom";
import { OfficeSkeleton } from "@/components/office/office-live";
import { OFFICE_POSTER } from "@/components/office/poster";
import { SystemBar } from "@/components/overview/system-bar";

export const metadata: Metadata = { title: "Офис" };

export default function OfficePage() {
  // the poster is the first thing painted (and the LCP): fetch it at once
  preload(OFFICE_POSTER, { as: "image", fetchPriority: "high" });
  return (
    <>
      <PageHeader
        ambient
        eyebrow="Офис"
        title="Виртуальный офис"
        description="Анимация включается только при реальной активной задаче. Нажмите на сотрудника, чтобы увидеть его задачу и последние результаты."
      />
      <Suspense fallback={<OfficeSkeleton />}>
        <OfficeSection />
      </Suspense>
      <SystemBar />
    </>
  );
}
