"use client";

import {
  useEffect, useLayoutEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FlaskConical } from "lucide-react";
import { usePolling } from "@/hooks/use-polling";
import { createStore } from "@/lib/store";
import { useDemoMode } from "@/components/office/demo-mode";
import type { OfficeSnapshot } from "@/lib/data/types";
import { cn } from "@/lib/utils";
import { transition } from "@/lib/motion";
import { getAgentDefinition } from "@/lib/agents/registry";
import { AGENT_ACTIVITY_LABEL } from "@/lib/domain/agent-status";
import {
  OfficeStage,
  type OfficeOverlayApi,
} from "@/components/office3d/office-stage";
import { AgentOrb } from "@/components/common/agent-orb";
import {
  BackHome,
  EdgeShades,
  FullscreenToggle,
  GLASS,
} from "@/components/office/immersive";
import { OFFICE_POSTER } from "@/components/office/poster";
import { buildDemoSnapshot } from "@/components/office/demo-data";
import { ErrorPanel } from "@/components/common/error-panel";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

export const POLL_MS = 4_000;

/**
 * The office before its data arrives: the same frame and the same poster as
 * the stage, so the swap is invisible (no jump in size or brightness).
 */
export function OfficeSkeleton() {
  return (
    <div
      className="overflow-hidden rounded-[22px] border border-white/[0.06] bg-[#0e0d0c] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)]"
      aria-busy="true"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- the LCP image,
          preloaded by the page; next/image adds nothing here */}
      <img
        src={OFFICE_POSTER}
        alt=""
        fetchPriority="high"
        className="block w-full object-cover"
        style={{ aspectRatio: "2 / 1" }}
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
  const [demo, setDemo] = useDemoMode();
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

  const next = useMemo(
    () => (demo ? buildDemoSnapshot(tick) : live.data),
    [demo, tick, live.data],
  );
  // Every poll lands in one store with structural sharing: what did not
  // change keeps its identity, so the office (scene, plates, board)
  // re-renders only the parts whose data really changed.
  const [store] = useState(() => createStore<OfficeSnapshot | null>(initial));
  useLayoutEffect(() => store.set(next), [store, next]);
  return { store, snapshot: next, demo, setDemo, live };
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
                <b className="font-semibold">Демо-режим.</b> Это примерные
                данные, чтобы посмотреть анимации. Они не из базы и не связаны с
                настоящей работой агентов.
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

/** The office before its data: the full-screen poster, as the stage shows it. */
export function OfficePosterFull() {
  return (
    <div className="absolute inset-0" aria-busy="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- decorative fill */}
      <img
        src={OFFICE_POSTER}
        alt=""
        aria-hidden
        className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl"
      />
      {/* eslint-disable-next-line @next/next/no-img-element -- the LCP image */}
      <img
        src={OFFICE_POSTER}
        alt=""
        fetchPriority="high"
        className="absolute top-1/2 left-0 min-h-full w-full -translate-y-1/2 object-cover"
        style={{ aspectRatio: "2 / 1" }}
      />
    </div>
  );
}

/** «Офис · работают N из 6» with a live dot. */
function WorkingPill({ working, total }: { working: number | null; total: number }) {
  return (
    <div
      className="glass inline-flex h-10 items-center gap-2.5 rounded-full px-4 text-[13px]"
      data-testid="office-working-count"
      role="status"
    >
      <span className="relative flex size-2">
        {working ? (
          <span className="absolute inset-0 animate-pulse-ring rounded-full bg-status-working" />
        ) : null}
        <span
          className={cn(
            "relative size-2 rounded-full",
            working ? "bg-status-working" : "bg-status-working/45",
          )}
        />
      </span>
      <span className="font-medium">Офис</span>
      <span className="text-muted-foreground" aria-hidden>
        ·
      </span>
      <span className="text-foreground/85 tabular-nums">
        {working === null ? "загрузка…" : `работают ${working} из ${total}`}
      </span>
    </div>
  );
}

function DemoButton({ feed }: { feed: OfficeFeed }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={feed.demo}
      onClick={() => feed.setDemo(!feed.demo)}
      data-testid="demo-toggle"
      className={cn(
        GLASS,
        "inline-flex h-10 items-center gap-2 px-3.5",
        feed.demo && "text-status-approval hover:text-status-approval",
      )}
      title="Демо-режим: примерные данные, не из базы"
    >
      <FlaskConical className="size-4" />
      <span className="hidden md:inline">Демо</span>
    </button>
  );
}

/** The glass controls over the office (top row). */
export function OfficeTopBar({
  feed,
  working = null,
  total = 6,
}: {
  feed?: OfficeFeed;
  working?: number | null;
  total?: number;
}) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-50 flex flex-col items-center gap-2 p-3 sm:p-4">
      <div className="flex w-full items-start justify-between gap-2">
        <div className="pointer-events-auto">
          <BackHome />
        </div>
        <div className="pointer-events-auto absolute left-1/2 -translate-x-1/2 max-sm:top-16 sm:top-4">
          <WorkingPill working={working} total={total} />
        </div>
        <div className="pointer-events-auto flex items-center gap-2">
          {feed && <DemoButton feed={feed} />}
          <FullscreenToggle />
        </div>
      </div>
      {feed && (
        <div className="pointer-events-auto w-full max-w-xl max-sm:mt-12">
          <AnimatePresence>
            {feed.demo && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={transition.enter}
                role="status"
                data-testid="demo-banner"
                className="glass mx-auto mt-1 w-fit rounded-full px-4 py-2 text-center text-[12.5px] text-status-approval"
              >
                <b className="font-semibold">Демо</b> · примерные данные, не из
                базы
              </motion.div>
            )}
          </AnimatePresence>
          {!feed.demo && feed.live.error && (
            <ErrorPanel
              title={
                feed.live.data
                  ? "Данные офиса не обновляются"
                  : "Не удалось загрузить офис"
              }
              message={feed.live.error}
              hint={feed.live.hint}
              onRetry={() => void feed.live.reload()}
            />
          )}
        </div>
      )}
    </div>
  );
}

/** Bottom bar: every agent as an orb and a name; a click opens their panel. */
function AvatarBar({ api }: { api: OfficeOverlayApi }) {
  return (
    <>
      <EdgeShades />
      <nav
        aria-label="Сотрудники"
        className="absolute inset-x-0 bottom-0 z-40 flex justify-center p-3 sm:p-5"
      >
        <ul className="glass flex max-w-full gap-1 overflow-x-auto rounded-[20px] p-1.5">
          {api.agents.map((a) => {
            const def = getAgentDefinition(a.id)!;
            const working = a.activity === "working";
            return (
              <li key={a.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => api.open(a.id)}
                  aria-haspopup="dialog"
                  aria-label={`${def.name}: ${AGENT_ACTIVITY_LABEL[a.activity]}`}
                  data-testid={`office-avatar-${a.id}`}
                  className={cn(
                    "flex items-center gap-2 rounded-[14px] py-1.5 pr-3.5 pl-1.5 transition-colors hover:bg-white/[0.07]",
                    api.selected === a.id && "bg-white/[0.09]",
                  )}
                >
                  <AgentOrb
                    id={a.id}
                    working={working}
                    dim={a.activity === "disabled"}
                    className="size-8"
                  />
                  <span className="font-display text-[13px] font-semibold">
                    {def.name}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

const renderBar = (api: OfficeOverlayApi) => <AvatarBar api={api} />;

/** The office page: the full-screen stage with its glass controls. */
export function OfficeLive({ initial }: { initial: OfficeSnapshot | null }) {
  const feed = useOfficeFeed(initial);
  const { snapshot, demo, live } = feed;
  const agents = snapshot?.agents.slice(0, 6);
  const working = agents
    ? agents.filter((a) => a.activity === "working").length
    : null;

  return (
    <>
      <div
        className={cn(
          "absolute inset-0 transition-opacity",
          !demo && live.error && live.data && "opacity-70",
        )}
      >
        {snapshot ? (
          <OfficeStage
            store={feed.store}
            fullscreen
            roster={false}
            overlay={renderBar}
          />
        ) : (
          <>
            <OfficePosterFull />
            <EdgeShades />
          </>
        )}
      </div>
      <OfficeTopBar feed={feed} working={working} total={agents?.length || 6} />
    </>
  );
}
