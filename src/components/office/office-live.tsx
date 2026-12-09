"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FlaskConical } from "lucide-react";
import { usePolling } from "@/hooks/use-polling";
import type { OfficeSnapshot } from "@/lib/data/types";
import { cn } from "@/lib/utils";
import { transition } from "@/lib/motion";
import { OfficeStage } from "@/components/office3d/office-stage";
import { buildDemoSnapshot } from "@/components/office/demo-data";
import { ErrorPanel } from "@/components/common/error-panel";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

export const POLL_MS = 4_000;

export function OfficeSkeleton() {
  return (
    <div
      className="overflow-hidden rounded-[22px] border border-white/[0.06] bg-[#0e0d0c]"
      aria-busy="true"
    >
      <div
        className="w-full bg-cover bg-center opacity-60"
        style={{
          aspectRatio: "2 / 1",
          backgroundImage: "url(/office/poster.webp)",
        }}
      />
    </div>
  );
}

/**
 * Live office feed. Polls /api/office every few seconds; the snapshot is
 * built from SQLite and health checks only. Demo mode swaps in clearly
 * labelled illustrative data and never touches the database.
 */
export function useOfficeFeed(initial: OfficeSnapshot | null) {
  const [demo, setDemo] = useState(false);
  const [tick, setTick] = useState(0);
  const live = usePolling<OfficeSnapshot>(
    demo ? null : "/api/office",
    POLL_MS,
    initial,
  );

  useEffect(() => {
    if (!demo) return;
    const id = setInterval(() => setTick((t) => t + 1), 2_000);
    return () => clearInterval(id);
  }, [demo]);

  const snapshot = useMemo(
    () => (demo ? buildDemoSnapshot(tick) : live.data),
    [demo, tick, live.data],
  );
  return { snapshot, demo, setDemo, live };
}

export type OfficeFeed = ReturnType<typeof useOfficeFeed>;

export function DemoToggle({ feed }: { feed: OfficeFeed }) {
  return (
    <div className="flex items-center gap-2">
      <Label
        htmlFor="demo-mode"
        className="cursor-pointer text-[12px] font-normal text-muted-foreground"
      >
        <FlaskConical className="size-3.5" />
        Демо-режим
      </Label>
      <Switch
        id="demo-mode"
        checked={feed.demo}
        onCheckedChange={feed.setDemo}
        data-testid="demo-toggle"
      />
    </div>
  );
}

export function FeedNotices({ feed }: { feed: OfficeFeed }) {
  const { demo, live } = feed;
  return (
    <>
      <AnimatePresence>
        {demo && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={transition.enter}
            className="overflow-hidden"
          >
            <div
              role="status"
              data-testid="demo-banner"
              className="flex items-center gap-2 rounded-[12px] border border-status-approval/30 bg-status-approval/[0.07] px-3.5 py-2.5 text-[12.5px] text-status-approval"
            >
              <FlaskConical className="size-3.5 shrink-0" />
              <span>
                <b className="font-semibold">DEMO MODE.</b> Показаны
                демонстрационные данные для просмотра анимаций. Они не из базы
                данных и не являются результатами работы агентов.
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {!demo && live.error && (
        <ErrorPanel
          title={
            live.data
              ? "Данные офиса не обновляются"
              : "Не удалось загрузить офис"
          }
          message={live.error}
          hint={live.hint}
          onRetry={() => void live.reload()}
        />
      )}
    </>
  );
}

/** The office page: the stage with its demo switch and live notices. */
export function OfficeLive({ initial }: { initial: OfficeSnapshot | null }) {
  const feed = useOfficeFeed(initial);
  const { snapshot, demo, live } = feed;
  const working =
    snapshot?.agents.filter((a) => a.activity === "working").length ?? 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
          <span className="font-medium text-foreground">6 AI-сотрудников</span>
          <span aria-hidden>·</span>
          <span data-testid="office-working-count">
            {working > 0 ? `работают: ${working}` : "активных задач нет"}
          </span>
          {!demo && live.lastUpdated && (
            <span className="hidden tabular-nums sm:inline">
              · обновляется каждые {POLL_MS / 1000} с
            </span>
          )}
        </div>
        <DemoToggle feed={feed} />
      </div>
      <FeedNotices feed={feed} />
      <div className={cn(!demo && live.error && live.data && "opacity-70")}>
        {snapshot ? (
          <OfficeStage snapshot={snapshot} />
        ) : (
          !live.error && <OfficeSkeleton />
        )}
      </div>
    </div>
  );
}
