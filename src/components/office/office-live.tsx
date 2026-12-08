"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FlaskConical } from "lucide-react";
import { usePolling } from "@/hooks/use-polling";
import type { OfficeSnapshot } from "@/lib/data/types";
import { cn } from "@/lib/utils";
import { Workstation } from "@/components/office/workstation";
import { WallScreen } from "@/components/office/wall-screen";
import { OfficeClock, OfficePlant, OfficeWindow } from "@/components/office/office-decor";
import { buildDemoSnapshot } from "@/components/office/demo-data";
import { ErrorPanel } from "@/components/common/error-panel";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

const POLL_MS = 4_000;

function OfficeScene({ snapshot }: { snapshot: OfficeSnapshot }) {
  const back = snapshot.agents.slice(0, 3);
  const front = snapshot.agents.slice(3, 6);
  return (
    <section
      aria-label="AI Office"
      data-testid="ai-office"
      className="relative overflow-hidden rounded-2xl border bg-office-floor shadow-soft"
    >
      {/* back wall */}
      <div className="relative bg-[linear-gradient(to_bottom,var(--office-wall),var(--office-wall-shade))] px-4 pt-4 pb-5 sm:px-6">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-[radial-gradient(ellipse_at_left,oklch(1_0_0/0.7),transparent_70%)]" />
        <div className="relative mx-auto flex max-w-[1100px] items-end justify-center gap-6">
          <div className="hidden h-[190px] shrink-0 self-end xl:block">
            <OfficeWindow />
          </div>
          <div className="h-auto min-h-[216px] w-full max-w-[720px] sm:h-[230px]">
            <WallScreen data={snapshot.screen} generatedAt={snapshot.generatedAt} demo={snapshot.demo} />
          </div>
          <div className="hidden shrink-0 flex-col items-center gap-10 self-stretch xl:flex">
            <OfficeClock />
            <div className="mt-auto h-[130px]">
              <OfficePlant />
            </div>
          </div>
        </div>
      </div>
      {/* skirting board */}
      <div className="h-2 border-y border-[oklch(0.88_0.01_75)] bg-[oklch(0.97_0.004_80)]" />

      {/* floor */}
      <div className="relative px-3 pt-3 pb-5 sm:px-6">
        <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_143px,var(--office-floor-line)_143px_144px)] opacity-60" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,oklch(0.3_0.02_70/0.05),transparent_30%)]" />
        <div className="pointer-events-none absolute -left-20 top-0 h-full w-1/2 bg-[radial-gradient(ellipse_at_top_left,oklch(1_0_0/0.45),transparent_65%)]" />
        <div className="relative mx-auto grid max-w-[1100px] grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-3 md:gap-x-6">
          {back.map((a) => (
            <Workstation key={a.id} agent={a} className="md:scale-[0.95]" />
          ))}
          {front.map((a) => (
            <Workstation key={a.id} agent={a} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function OfficeSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border bg-office-floor shadow-soft" aria-busy="true">
      <div className="flex h-[252px] items-end justify-center bg-office-wall px-6 pb-6">
        <div className="h-[230px] w-full max-w-[720px] animate-pulse rounded-[14px] bg-screen/90" />
      </div>
      <div className="grid grid-cols-2 gap-6 p-6 md:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-[200px] animate-pulse rounded-2xl bg-card/60" />
        ))}
      </div>
    </div>
  );
}

/**
 * Live AI Office. Polls /api/office every few seconds; the snapshot is built
 * from SQLite and health checks only. Demo mode swaps in clearly-labelled
 * illustrative data and never touches the database.
 */
export function OfficeLive({ initial }: { initial: OfficeSnapshot | null }) {
  const [demo, setDemo] = useState(false);
  const [tick, setTick] = useState(0);
  const live = usePolling<OfficeSnapshot>(demo ? null : "/api/office", POLL_MS, initial);

  useEffect(() => {
    if (!demo) return;
    const id = setInterval(() => setTick((t) => t + 1), 2_000);
    return () => clearInterval(id);
  }, [demo]);

  const snapshot = useMemo(() => (demo ? buildDemoSnapshot(tick) : live.data), [demo, tick, live.data]);
  const working = snapshot?.agents.filter((a) => a.activity === "working").length ?? 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
          <span className="font-medium text-foreground">6 AI-сотрудников</span>
          <span aria-hidden>·</span>
          <span data-testid="office-working-count">{working > 0 ? `работают: ${working}` : "активных задач нет"}</span>
          {!demo && live.lastUpdated && (
            <span className="hidden tabular-nums sm:inline">· обновляется каждые {POLL_MS / 1000} с</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="demo-mode" className="cursor-pointer text-[12px] font-normal text-muted-foreground">
            <FlaskConical className="size-3.5" />
            Демо-режим
          </Label>
          <Switch id="demo-mode" checked={demo} onCheckedChange={setDemo} data-testid="demo-toggle" />
        </div>
      </div>

      <AnimatePresence>
        {demo && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div
              role="status"
              data-testid="demo-banner"
              className="flex items-center gap-2 rounded-lg border border-[oklch(0.88_0.08_85)] bg-[oklch(0.975_0.035_90)] px-3 py-2 text-[12px] text-[oklch(0.42_0.09_65)]"
            >
              <FlaskConical className="size-3.5 shrink-0" />
              <span>
                <b className="font-semibold">DEMO MODE.</b> Показаны демонстрационные данные для просмотра анимаций. Они не
                из базы данных и не являются результатами работы агентов.
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!demo && live.error && (
        <ErrorPanel
          title={live.data ? "Данные офиса не обновляются" : "Не удалось загрузить офис"}
          message={live.error}
          hint={live.hint}
          onRetry={() => void live.reload()}
        />
      )}

      <div className={cn(!demo && live.error && live.data && "opacity-70")}>
        {snapshot ? <OfficeScene snapshot={snapshot} /> : !live.error && <OfficeSkeleton />}
      </div>
    </div>
  );
}
