"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { getAgentDefinition } from "@/lib/agents/registry";
import { AGENT_ACTIVITY_LABEL } from "@/lib/domain/agent-status";
import type { AgentOverview, OfficeSnapshot } from "@/lib/data/types";
import { cn } from "@/lib/utils";
import { SCENE_H, SCENE_W, SCREEN_BOX, SceneBackdrop } from "@/components/office/scene-backdrop";
import { StationArt } from "@/components/office/station-art";
import { WallScreen } from "@/components/office/wall-screen";
import { StatusDot, activityTone } from "@/components/common/status-dot";
import { ActivityBadge } from "@/components/common/status-badge";
import { AgentAvatar } from "@/components/office/person";

/** Station placement: back row (smaller, further) and front row. */
const SLOTS = [
  { cx: 430, top: 292, scale: 1 },
  { cx: 800, top: 292, scale: 1 },
  { cx: 1170, top: 292, scale: 1 },
  { cx: 320, top: 505, scale: 1.25 },
  { cx: 800, top: 505, scale: 1.25 },
  { cx: 1280, top: 505, scale: 1.25 },
] as const;

const pctX = (x: number) => `${(x / SCENE_W) * 100}%`;
const pctY = (y: number) => `${(y / SCENE_H) * 100}%`;

function statusText(agent: AgentOverview, tagline: string): string {
  switch (agent.activity) {
    case "working":
      return agent.activeTask?.currentStep ?? agent.activeTask?.title ?? "Работает";
    case "queued":
      return `В очереди: ${agent.queuedCount}`;
    case "waiting_approval":
      return "Ждёт вашего решения";
    case "error":
      return "Последняя задача с ошибкой";
    case "disabled":
      return "Отключён";
    default:
      return tagline;
  }
}

function HoverCard({ agent }: { agent: AgentOverview }) {
  const def = getAgentDefinition(agent.id)!;
  const t = agent.activeTask;
  return (
    <div className="w-[260px] rounded-xl border border-border bg-popover/95 p-3 text-left shadow-lift backdrop-blur">
      <div className="flex items-center gap-2.5">
        <AgentAvatar appearance={def.appearance} className="size-9" />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold leading-tight">{def.name}</div>
          <div className="truncate text-[12px] text-muted-foreground">{def.role}</div>
        </div>
        <ActivityBadge activity={agent.activity} />
      </div>
      <p className="mt-2 text-[12px] leading-snug text-muted-foreground">{def.tagline}</p>
      {t && (
        <div className="mt-2.5 rounded-lg bg-muted/70 p-2">
          <div className="truncate text-[12px] font-medium">{t.title}</div>
          {t.currentStep && <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{t.currentStep}</div>}
          <div className="mt-1.5 flex items-center gap-2">
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-background">
              <div className="h-full rounded-full bg-status-working" style={{ width: `${t.progress}%` }} />
            </div>
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{t.progress}%</span>
          </div>
        </div>
      )}
      <div className="mt-2.5 flex items-center justify-between text-[11px] text-muted-foreground">
        <span>
          В очереди: <b className="font-medium text-foreground">{agent.queuedCount}</b>
          {agent.pendingApprovals > 0 && (
            <>
              {" "}· подтвердить: <b className="font-medium text-status-approval">{agent.pendingApprovals}</b>
            </>
          )}
        </span>
        <span className="inline-flex items-center gap-0.5 text-foreground">
          Открыть <ArrowUpRight className="size-3" />
        </span>
      </div>
    </div>
  );
}

export function OfficeScene({ snapshot }: { snapshot: OfficeSnapshot }) {
  const [hovered, setHovered] = useState<string | null>(null);
  const reduce = useReducedMotion();
  const agents = snapshot.agents.slice(0, 6);

  return (
    <section aria-label="AI Office" data-testid="ai-office" className="@container overflow-hidden rounded-2xl border bg-[oklch(0.13_0.006_190)] shadow-soft">
      <div className="relative w-full" style={{ aspectRatio: `${SCENE_W} / ${SCENE_H}` }}>
        <svg viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} className="absolute inset-0 size-full" role="img" aria-label="Виртуальный офис с шестью AI-сотрудниками">
          <SceneBackdrop />
          {agents.map((agent, i) => {
            const def = getAgentDefinition(agent.id);
            const slot = SLOTS[i];
            if (!def || !slot) return null;
            const x = slot.cx - 130 * slot.scale;
            return (
              <g key={agent.id} transform={`translate(${x} ${slot.top}) scale(${slot.scale})`}>
                <motion.g
                  animate={{ scale: hovered === agent.id && !reduce ? 1.04 : 1 }}
                  transition={{ type: "spring", stiffness: 300, damping: 24 }}
                  style={{ originX: 0.5, originY: 1 }}
                >
                  <StationArt id={agent.id} appearance={def.appearance} activity={agent.activity} highlighted={hovered === agent.id} />
                </motion.g>
              </g>
            );
          })}
        </svg>

        {/* media wall with live data */}
        <div
          className="absolute hidden @2xl:block"
          style={{ left: pctX(SCREEN_BOX.x), top: pctY(SCREEN_BOX.y), width: pctX(SCREEN_BOX.w), height: pctY(SCREEN_BOX.h) }}
        >
          <WallScreen data={snapshot.screen} generatedAt={snapshot.generatedAt} demo={snapshot.demo} />
        </div>

        {/* interactive layer: hotspots, name plates, hover cards */}
        {agents.map((agent, i) => {
          const def = getAgentDefinition(agent.id);
          const slot = SLOTS[i];
          if (!def || !slot) return null;
          const w = 250 * slot.scale;
          const h = 160 * slot.scale;
          const top = slot.top + 46 * slot.scale;
          const isHover = hovered === agent.id;
          return (
            <div key={agent.id}>
              <Link
                href={`/agents/${agent.id}`}
                data-testid={`workstation-${agent.id}`}
                data-activity={agent.activity}
                aria-label={`${def.name}, ${def.role} — ${AGENT_ACTIVITY_LABEL[agent.activity]}. Открыть страницу агента`}
                onMouseEnter={() => setHovered(agent.id)}
                onMouseLeave={() => setHovered((h) => (h === agent.id ? null : h))}
                onFocus={() => setHovered(agent.id)}
                onBlur={() => setHovered((h) => (h === agent.id ? null : h))}
                className="absolute z-10 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
                style={{ left: pctX(slot.cx - w / 2), top: pctY(top), width: pctX(w), height: pctY(h) }}
              />
              {/* name plate */}
              <div
                className="pointer-events-none absolute z-[5] hidden -translate-x-1/2 @2xl:block"
                style={{ left: pctX(slot.cx), top: pctY(slot.top + 212 * slot.scale) }}
              >
                <div
                  className={cn(
                    "flex max-w-[210px] items-center gap-2 rounded-full border bg-background/80 py-1 pr-3 pl-2 backdrop-blur-sm transition-colors",
                    isHover ? "border-brand/50" : "border-border/80",
                  )}
                >
                  <StatusDot tone={activityTone(agent.activity)} pulse={agent.activity === "working"} />
                  <span className="text-[12px] font-semibold whitespace-nowrap">{def.name}</span>
                  <span className="truncate text-[11px] text-muted-foreground">{statusText(agent, def.role)}</span>
                </div>
              </div>
              <AnimatePresence>
                {isHover && (
                  <motion.div
                    initial={reduce ? false : { opacity: 0, y: i < 3 ? -6 : 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.16 }}
                    className={cn("pointer-events-none absolute z-20 hidden -translate-x-1/2 @2xl:block", i >= 3 && "-translate-y-full")}
                    style={{ left: pctX(slot.cx), top: pctY(i < 3 ? slot.top + 250 * slot.scale : slot.top + 40 * slot.scale) }}
                  >
                    <HoverCard agent={agent} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* compact layout for narrow containers: board + agent list */}
      <div className="space-y-3 border-t p-3 @2xl:hidden">
        <div className="h-[190px]">
          <WallScreen data={snapshot.screen} generatedAt={snapshot.generatedAt} demo={snapshot.demo} />
        </div>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {agents.map((agent) => {
            const def = getAgentDefinition(agent.id)!;
            return (
              <li key={agent.id}>
                <Link href={`/agents/${agent.id}`} className="flex items-center gap-2.5 rounded-lg border bg-card px-2.5 py-2 hover:bg-accent">
                  <AgentAvatar appearance={def.appearance} className="size-8" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium">{def.name}</div>
                    <div className="truncate text-[12px] text-muted-foreground">{statusText(agent, def.role)}</div>
                  </div>
                  <ActivityBadge activity={agent.activity} />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
