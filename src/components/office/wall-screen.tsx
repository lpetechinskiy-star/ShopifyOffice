"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CircleCheck, OctagonAlert, TriangleAlert } from "lucide-react";
import type { WallScreenData } from "@/lib/data/types";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * The office media wall. Every number comes from the snapshot built from
 * SQLite; empty states say plainly that there is nothing yet.
 */

function Kpi({ label, value, tone, title }: { label: string; value: number; tone: "ok" | "info" | "warn" | "error"; title?: string }) {
  const color = value === 0 ? "text-screen-foreground/70" : { ok: "text-status-working", info: "text-status-queued", warn: "text-status-approval", error: "text-status-error" }[tone];
  return (
    <div className="min-w-0 rounded-md border border-screen-border/70 bg-screen-panel px-2 py-1.5" title={title}>
      <div className={cn("font-mono text-[17px] leading-none font-medium tabular-nums", color)}>{value}</div>
      <div className="mt-1 truncate text-[10px] text-screen-muted">{label}</div>
    </div>
  );
}

const rowAnim = {
  initial: { opacity: 0, y: 3 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0 },
  transition: { duration: 0.25 },
} as const;

export function WallScreen({
  data,
  generatedAt,
  demo,
  className,
}: {
  data: WallScreenData;
  generatedAt: string;
  demo: boolean;
  className?: string;
}) {
  const recent = [
    ...data.recentCompleted.map((t) => ({ id: `t-${t.id}`, label: t.title, meta: `${t.agentName ?? "Orchestrator"} · ${t.completedAt ? formatRelative(t.completedAt) : ""}`, at: t.completedAt ?? t.createdAt })),
    ...data.products.latest.map((p) => ({ id: `p-${p.id}`, label: p.name, meta: `Новый товар · ${formatRelative(p.researchedAt)}`, at: p.researchedAt })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 2);
  const alerts = [
    ...data.errors.map((e) => ({ id: e.id, kind: "error" as const, text: e.message })),
    ...data.warnings.map((w) => ({ id: w.id, kind: "warn" as const, text: w.message })),
  ].slice(0, 2);

  return (
    <div
      data-testid="wall-screen"
      className={cn("@container relative flex h-full flex-col overflow-hidden rounded-[10px] bg-screen p-2.5 text-screen-foreground", className)}
    >
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(160deg,oklch(1_0_0/0.05),transparent_35%)]" />
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-status-working" />
          <span className="text-[11px] font-medium tracking-wide">Command Board</span>
          {demo && <span className="rounded bg-status-approval px-1 text-[9px] font-semibold text-black/80">DEMO</span>}
        </div>
        <span className="font-mono text-[10px] text-screen-muted tabular-nums">
          {new Date(generatedAt).toLocaleTimeString("ru", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        <Kpi label="В работе" value={data.workingTasks.length} tone="ok" />
        <Kpi label="В очереди" value={data.queuedCount} tone="info" />
        <Kpi label="Решения" value={data.pendingApprovals} tone="warn" />
        <Kpi label="Ошибки" value={data.failedLast24h} tone="error" title="Ошибки за последние 24 часа" />
      </div>

      <div className="mt-2 grid min-h-0 flex-1 grid-cols-1 gap-2 @[400px]:grid-cols-2">
        <div className="min-h-0 min-w-0">
          <div className="mb-1 text-[10px] tracking-wide text-screen-muted uppercase">Сейчас выполняется</div>
          <div className="space-y-1.5">
            <AnimatePresence initial={false}>
              {data.workingTasks.slice(0, 3).map((t) => (
                <motion.div key={t.id} {...rowAnim} className="min-w-0">
                  <div className="flex items-baseline justify-between gap-2 text-[11px]">
                    <span className="truncate">{t.title}</span>
                    <span className="shrink-0 font-mono text-[10px] text-screen-muted tabular-nums">{t.progress}%</span>
                  </div>
                  <div className="mt-0.5 h-[3px] overflow-hidden rounded-full bg-screen-border">
                    <motion.div className="h-full rounded-full bg-status-working" initial={false} animate={{ width: `${t.progress}%` }} transition={{ duration: 0.6 }} />
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            {data.workingTasks.length === 0 && <p className="text-[11px] leading-snug text-screen-muted">Активных задач нет. Агенты ждут заданий.</p>}
          </div>
        </div>
        <div className="hidden min-h-0 min-w-0 space-y-1.5 @[400px]:block">
          <div className="mb-1 text-[10px] tracking-wide text-screen-muted uppercase">{alerts.length ? "Внимание" : "Последние результаты"}</div>
          {alerts.length > 0
            ? alerts.map((a) => (
                <div key={a.id} className="flex min-w-0 gap-1.5">
                  {a.kind === "error" ? <OctagonAlert className="mt-px size-3 shrink-0 text-status-error" /> : <TriangleAlert className="mt-px size-3 shrink-0 text-status-approval" />}
                  <span className="line-clamp-2 text-[11px] leading-snug">{a.text}</span>
                </div>
              ))
            : recent.map((r) => (
                <div key={r.id} className="flex min-w-0 gap-1.5">
                  <CircleCheck className="mt-px size-3 shrink-0 text-status-working" />
                  <div className="min-w-0">
                    <div className="truncate text-[11px]">{r.label}</div>
                    <div className="truncate text-[10px] text-screen-muted">{r.meta}</div>
                  </div>
                </div>
              ))}
          {alerts.length === 0 && recent.length === 0 && <p className="text-[11px] leading-snug text-screen-muted">Результатов пока нет.</p>}
        </div>
      </div>
    </div>
  );
}
