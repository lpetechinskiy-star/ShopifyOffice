"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { WallScreenData } from "@/lib/data/types";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { ease } from "@/lib/motion";

/** Native size of the board; the overlay maps it onto the 3D wall screen. */
export const BOARD_W = 470;
export const BOARD_H = 188;

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "working" | "queued" | "approval" | "error";
}) {
  const color =
    value === 0
      ? "text-[#e9e4dc]/45"
      : {
          working: "text-status-working",
          queued: "text-status-queued",
          approval: "text-status-approval",
          error: "text-status-error",
        }[tone];
  return (
    <div className="min-w-0">
      <div
        className={cn(
          "font-display text-[26px] leading-none font-medium tracking-[-0.02em] tabular-nums",
          color,
        )}
      >
        <AnimatedNumber value={value} />
      </div>
      <div className="mt-1.5 text-[10px] tracking-[0.08em] text-[#e9e4dc]/50 uppercase">
        {label}
      </div>
    </div>
  );
}

/**
 * The Command Board on the office wall. Every value comes from the live
 * snapshot (SQLite); empty states say so plainly instead of inventing work.
 */
export function CommandBoard({
  data,
  generatedAt,
  demo,
  compact = false,
}: {
  data: WallScreenData;
  generatedAt: string;
  demo: boolean;
  compact?: boolean;
}) {
  const latest = [...data.recentCompleted].sort((a, b) =>
    (b.completedAt ?? "").localeCompare(a.completedAt ?? ""),
  )[0];
  const alert = data.errors[0]?.message ?? data.warnings[0]?.message ?? null;

  return (
    <div
      data-testid="wall-screen"
      className="relative flex size-full flex-col overflow-hidden rounded-[6px] bg-[linear-gradient(180deg,#0f1513_0%,#0b0f0e_100%)] px-4 py-3 text-[#e9e4dc] ring-1 ring-white/[0.06]"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_20%_0%,rgba(149,191,71,0.09),transparent_60%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.05)_0%,transparent_28%)]" />

      <div className="relative flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="relative flex size-1.5">
            <span className="absolute inset-0 rounded-full bg-status-working motion-safe:animate-ping motion-safe:[animation-duration:2.4s]" />
            <span className="relative size-1.5 rounded-full bg-status-working" />
          </span>
          <span className="text-[11px] font-medium tracking-[0.14em] uppercase">
            Command Board
          </span>
          {demo && (
            <span className="rounded-[3px] bg-status-approval px-1.5 py-px text-[9px] font-semibold tracking-wider text-black/80">
              DEMO
            </span>
          )}
        </div>
        <span className="font-mono text-[10px] text-[#e9e4dc]/45 tabular-nums">
          {new Date(generatedAt).toLocaleTimeString("ru", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })}
        </span>
      </div>

      <div
        className={cn(
          "relative mt-3 grid min-h-0 flex-1 gap-4",
          compact ? "grid-cols-1" : "grid-cols-[1fr_176px]",
        )}
      >
        <div className="min-w-0">
          <div className="mb-2 text-[10px] tracking-[0.08em] text-[#e9e4dc]/50 uppercase">
            Сейчас выполняется
          </div>
          <div className="space-y-2.5">
            <AnimatePresence initial={false}>
              {data.workingTasks.slice(0, 3).map((t) => (
                <motion.div
                  key={t.id}
                  layout
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35, ease: ease.out }}
                >
                  <div className="flex items-baseline justify-between gap-3 text-[12px]">
                    <span className="truncate">{t.title}</span>
                    <span className="shrink-0 font-mono text-[10px] text-[#e9e4dc]/50 tabular-nums">
                      {t.agentName ? `${t.agentName} · ` : ""}
                      {t.progress}%
                    </span>
                  </div>
                  <div className="mt-1 h-[2px] overflow-hidden rounded-full bg-white/[0.07]">
                    <motion.div
                      className="h-full rounded-full bg-status-working"
                      initial={false}
                      animate={{ width: `${t.progress}%` }}
                      transition={{ duration: 0.8, ease: ease.out }}
                    />
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            {data.workingTasks.length === 0 && (
              <p className="max-w-[230px] text-[12px] leading-snug text-[#e9e4dc]/55">
                Активных задач нет. Агенты ждут заданий — запустите миссию ниже.
              </p>
            )}
          </div>
          <div className="mt-3 truncate text-[10px] text-[#e9e4dc]/45">
            {alert ? (
              <span className="text-status-error/90">⚠ {alert}</span>
            ) : latest ? (
              <>
                Последний результат:{" "}
                <span className="text-[#e9e4dc]/75">{latest.title}</span>
                {latest.completedAt &&
                  ` · ${formatRelative(latest.completedAt)}`}
              </>
            ) : (
              "Результатов пока нет"
            )}
          </div>
        </div>
        <div
          className={cn(
            "grid content-start gap-x-4 gap-y-3",
            compact
              ? "order-first grid-cols-4"
              : "grid-cols-2 border-l border-white/[0.06] pl-4",
          )}
        >
          <Metric
            label="В работе"
            value={data.workingTasks.length}
            tone="working"
          />
          <Metric label="Очередь" value={data.queuedCount} tone="queued" />
          <Metric
            label="Решения"
            value={data.pendingApprovals}
            tone="approval"
          />
          <Metric label="Ошибки 24ч" value={data.failedLast24h} tone="error" />
        </div>
      </div>
    </div>
  );
}
