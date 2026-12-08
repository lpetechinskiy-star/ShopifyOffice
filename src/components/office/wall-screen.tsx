"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CircleCheck, OctagonAlert, TriangleAlert } from "lucide-react";
import type { WallScreenData } from "@/lib/data/types";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

function Kpi({ label, value, tone }: { label: string; value: number; tone?: "ok" | "warn" | "error" | "info" }) {
  const color =
    value === 0
      ? "text-screen-foreground"
      : tone === "ok"
        ? "text-[oklch(0.8_0.14_158)]"
        : tone === "warn"
          ? "text-[oklch(0.84_0.13_80)]"
          : tone === "error"
            ? "text-[oklch(0.75_0.16_22)]"
            : tone === "info"
              ? "text-[oklch(0.78_0.1_250)]"
              : "text-screen-foreground";
  return (
    <div className="min-w-0 rounded-lg bg-screen-panel px-2.5 py-2">
      <div className={cn("font-mono text-lg leading-none font-medium tabular-nums", color)}>{value}</div>
      <div className="mt-1 truncate text-[10px] tracking-wide text-screen-muted uppercase">{label}</div>
    </div>
  );
}

function Panel({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-h-0 min-w-0 flex-col rounded-lg bg-screen-panel p-2.5", className)}>
      <div className="mb-1.5 text-[10px] font-medium tracking-wide text-screen-muted uppercase">{title}</div>
      <div className="min-h-0 flex-1 space-y-1.5 overflow-hidden">{children}</div>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] leading-snug text-screen-muted/80">{children}</p>;
}

const rowAnim = {
  initial: { opacity: 0, y: 4 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0 },
  transition: { duration: 0.25 },
} as const;

export function WallScreen({ data, generatedAt, demo }: { data: WallScreenData; generatedAt: string; demo: boolean }) {
  const recent = [
    ...data.recentCompleted.map((t) => ({
      id: `t-${t.id}`,
      label: t.title,
      meta: `${t.agentName ?? "Orchestrator"} · ${t.completedAt ? formatRelative(t.completedAt) : ""}`,
      at: t.completedAt ?? t.createdAt,
    })),
    ...data.products.latest.map((p) => ({
      id: `p-${p.id}`,
      label: `Товар: ${p.name}`,
      meta: `Product Research · ${formatRelative(p.researchedAt)}`,
      at: p.researchedAt,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 2);

  const alerts = [
    ...data.errors.map((e) => ({ id: e.id, kind: "error" as const, text: e.message })),
    ...data.warnings.map((w) => ({ id: w.id, kind: "warn" as const, text: w.message })),
  ].slice(0, 3);

  return (
    <div
      data-testid="wall-screen"
      className="relative flex h-full flex-col rounded-[14px] border-[5px] border-[oklch(0.17_0.01_260)] bg-screen p-3 text-screen-foreground shadow-[0_18px_40px_-14px_oklch(0.2_0.02_260/0.45)]"
    >
      <div className="pointer-events-none absolute inset-0 rounded-[9px] bg-[linear-gradient(135deg,oklch(1_0_0/0.06),transparent_40%)]" />
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="relative flex size-1.5">
            <span className="absolute inset-0 animate-pulse-ring rounded-full bg-status-working" />
            <span className="relative size-1.5 rounded-full bg-status-working" />
          </span>
          <span className="text-[11px] font-medium tracking-wide">Command Board</span>
          {demo && (
            <span className="rounded bg-[oklch(0.84_0.13_80)] px-1 text-[9px] font-semibold tracking-wide text-[oklch(0.25_0.05_70)]">
              DEMO
            </span>
          )}
        </div>
        <span className="font-mono text-[10px] text-screen-muted tabular-nums">
          {new Date(generatedAt).toLocaleTimeString("ru", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
        <Kpi label="В работе" value={data.workingTasks.length} tone="ok" />
        <Kpi label="В очереди" value={data.queuedCount} tone="info" />
        <Kpi label="Подтвердить" value={data.pendingApprovals} tone="warn" />
        <Kpi label="Товаров" value={data.products.total} />
        <Kpi label="Ошибок 24ч" value={data.failedLast24h} tone="error" />
      </div>

      <div className="mt-1.5 grid min-h-0 flex-1 grid-cols-1 gap-1.5 sm:grid-cols-3">
        <Panel title={`Задачи в работе · агентов: ${data.activeAgents}`}>
          <AnimatePresence initial={false}>
            {data.workingTasks.slice(0, 2).map((t) => (
              <motion.div key={t.id} {...rowAnim} className="min-w-0">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate">{t.title}</span>
                  <span className="shrink-0 text-[10px] text-screen-muted">
                    {t.agentName ?? "Orchestrator"} · <span className="font-mono tabular-nums">{t.progress}%</span>
                  </span>
                </div>
                <div className="mt-0.5 h-[3px] overflow-hidden rounded-full bg-screen-border">
                  <motion.div
                    className="h-full rounded-full bg-status-working"
                    initial={false}
                    animate={{ width: `${t.progress}%` }}
                    transition={{ duration: 0.6 }}
                  />
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {data.workingTasks.length > 2 && <Empty>и ещё {data.workingTasks.length - 2}</Empty>}
          {data.workingTasks.length === 0 && <Empty>Нет активных задач. Агенты ожидают заданий.</Empty>}
        </Panel>

        <Panel title="Последние результаты">
          <AnimatePresence initial={false}>
            {recent.map((r) => (
              <motion.div key={r.id} {...rowAnim} className="flex min-w-0 gap-1.5">
                <CircleCheck className="mt-px size-3 shrink-0 text-[oklch(0.8_0.14_158)]" />
                <div className="min-w-0">
                  <div className="truncate text-[11px]">{r.label}</div>
                  <div className="truncate text-[10px] text-screen-muted">{r.meta}</div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {recent.length === 0 && <Empty>Завершённых исследований пока нет.</Empty>}
        </Panel>

        <Panel title="Предупреждения и ошибки">
          <AnimatePresence initial={false}>
            {alerts.map((a) => (
              <motion.div key={a.id} {...rowAnim} className="flex min-w-0 gap-1.5">
                {a.kind === "error" ? (
                  <OctagonAlert className="mt-px size-3 shrink-0 text-[oklch(0.75_0.16_22)]" />
                ) : (
                  <TriangleAlert className="mt-px size-3 shrink-0 text-[oklch(0.84_0.13_80)]" />
                )}
                <span className="line-clamp-2 text-[11px] leading-snug">{a.text}</span>
              </motion.div>
            ))}
          </AnimatePresence>
          {alerts.length === 0 && <Empty>Всё спокойно — предупреждений нет.</Empty>}
        </Panel>
      </div>
    </div>
  );
}
