"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FlaskConical } from "lucide-react";
import { usePolling } from "@/hooks/use-polling";
import type { OfficeSnapshot } from "@/lib/data/types";
import { cn } from "@/lib/utils";
import { OfficeScene } from "@/components/office/office-scene";
import { KpiRow } from "@/components/overview/kpi-row";
import { MissionForm } from "@/components/overview/mission-form";
import { RecentWorkflows } from "@/components/overview/recent-workflows";
import { SCENE_H, SCENE_W } from "@/components/office/scene-backdrop";
import { buildDemoSnapshot } from "@/components/office/demo-data";
import { ErrorPanel } from "@/components/common/error-panel";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

const POLL_MS = 4_000;

export function OfficeSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-soft" aria-busy="true">
      <div className="w-full animate-pulse bg-[oklch(0.17_0.007_190)]" style={{ aspectRatio: `${SCENE_W} / ${SCENE_H}` }} />
    </div>
  );
}

/**
 * Live AI Office. Polls /api/office every few seconds; the snapshot is built
 * from SQLite and health checks only. Demo mode swaps in clearly-labelled
 * illustrative data and never touches the database.
 */
export function OfficeLive({ initial, variant = "office" }: { initial: OfficeSnapshot | null; variant?: "office" | "overview" }) {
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
              className="flex items-center gap-2 rounded-lg border border-status-approval/40 bg-status-approval/10 px-3 py-2 text-[12px] text-status-approval"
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

      {snapshot && variant === "overview" && <KpiRow kpis={snapshot.kpis} demo={snapshot.demo} />}
      <div className={cn(!demo && live.error && live.data && "opacity-70")}>
        {snapshot ? <OfficeScene snapshot={snapshot} /> : !live.error && <OfficeSkeleton />}
      </div>
      {snapshot && variant === "overview" && (
        <div className="grid gap-3 pt-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <MissionForm />
          <RecentWorkflows workflows={snapshot.workflows} />
        </div>
      )}
    </div>
  );
}
