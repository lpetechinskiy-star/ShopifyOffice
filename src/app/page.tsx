import { Suspense } from "react";
import { OfficeSection } from "@/components/office/office-section";
import { preload } from "react-dom";
import { OfficeSkeleton } from "@/components/office/office-live";
import { OFFICE_POSTER } from "@/components/office/poster";

export default function OverviewPage() {
  // the poster is the first thing painted (and the LCP): fetch it at once
  preload(OFFICE_POSTER, { as: "image", fetchPriority: "high" });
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
