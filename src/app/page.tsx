import { Suspense } from "react";
import { OfficeSection } from "@/components/office/office-section";
import { OfficeSkeleton } from "@/components/office/office-live";

export default function OverviewPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="h-[120px]" aria-hidden />
          <OfficeSkeleton />
        </div>
      }
    >
      <OfficeSection variant="overview" />
    </Suspense>
  );
}
