"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { createStore } from "@/lib/store";
import { buildDemoSnapshot } from "@/components/office/demo-data";
import {
  createController,
  QUALITY,
  type QualityTier,
} from "@/components/office3d/controller";
import {
  PerfOverlay,
  PerfProbe,
  type PerfStats,
} from "@/app/lab/office/perf-probe";

/** Development harness: renders the bare scene for visual checks and portraits. */
const OfficeLab = dynamic(
  () =>
    import("@/components/office3d/scene").then((m) => {
      const Canvas = m.default;
      return function Lab() {
        const [stats, setStats] = useState<PerfStats | null>(null);
        const q = new URLSearchParams(window.location.search);
        const tier = (q.get("office") ?? "high") as QualityTier;
        const c = q.get("cam")?.split(",").map(Number);
        const view =
          c && c.length === 7
            ? {
                position: [c[0], c[1], c[2]] as [number, number, number],
                target: [c[3], c[4], c[5]] as [number, number, number],
                fov: c[6],
              }
            : undefined;
        const snapshot = buildDemoSnapshot(Number(q.get("tick") ?? 3));
        // ?work: everyone at the keyboard, to check the typing hands
        if (q.get("work"))
          snapshot.agents = snapshot.agents.map((a) => ({
            ...a,
            activity: "working",
          }));
        if (q.get("idle"))
          snapshot.agents = snapshot.agents.map((a) => ({
            ...a,
            activity: "idle",
            activeTask: null,
          }));
        const [store] = useState(() => createStore(snapshot));
        return (
          <>
            <PerfOverlay stats={q.has("noperf") ? null : stats} />
            <Canvas
              store={store}
              ctl={createController()}
              view={view}
              quality={QUALITY[tier] ?? QUALITY.high}
              reduced={q.has("still")}
              // capture scripts wait for <html data-people="6">
              onPeople={(n) =>
                (document.documentElement.dataset.people = String(n))
              }
            >
              <PerfProbe onStats={setStats} />
            </Canvas>
          </>
        );
      };
    }),
  { ssr: false },
);

export function LabScene() {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        background: "#0e0d0c",
      }}
    >
      <OfficeLab />
    </div>
  );
}
