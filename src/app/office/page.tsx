import type { Metadata } from "next";
import { Suspense } from "react";
import { preload } from "react-dom";
import { OfficeSection } from "@/components/office/office-section";
import {
  OfficePosterFull,
  OfficeTopBar,
} from "@/components/office/office-live";
import { EdgeShades, ImmersiveLayer } from "@/components/office/immersive";
import { OFFICE_POSTER } from "@/components/office/poster";

export const metadata: Metadata = { title: "Офис" };

/** The office as a full-screen tab: the scene and glass controls, nothing else. */
export default function OfficePage() {
  // the poster is the first thing painted (and the LCP): fetch it at once
  preload(OFFICE_POSTER, { as: "image", fetchPriority: "high" });
  return (
    <ImmersiveLayer>
      <Suspense
        fallback={
          <>
            <OfficePosterFull />
            <EdgeShades />
            <OfficeTopBar />
          </>
        }
      >
        <OfficeSection />
      </Suspense>
    </ImmersiveLayer>
  );
}
