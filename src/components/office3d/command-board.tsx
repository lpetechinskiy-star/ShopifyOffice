"use client";

import { memo, useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  Hand,
  Layers,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { WallScreenData } from "@/lib/data/types";
import { getAgentDefinition } from "@/lib/agents/registry";
import { cn } from "@/lib/utils";
import { AnimatedNumber } from "@/components/motion/animated-number";
import { ease } from "@/lib/motion";

/** Design size of the dashboard, in CSS px. */
const DESIGN_W = 470;
const DESIGN_H = 188;
/**
 * Native size of the board. It is laid out at the design size and zoomed
 * up (CSS zoom re-lays out text, it does not scale a bitmap), then the
 * overlay maps it down onto the 3D wall screen — so text stays sharp.
 */
export const BOARD_W = 1175;
export const BOARD_H = 470;
const ZOOM = BOARD_W / DESIGN_W;

type Tone = "working" | "neutral" | "approval" | "error";

const TONE_TEXT: Record<Tone, string> = {
  working: "text-status-working",
  neutral: "text-[#e9e4dc]",
  approval: "text-status-approval",
  error: "text-status-error",
};
const TONE_STROKE: Record<Tone, string> = {
  working: "var(--status-working)",
  neutral: "rgba(233,228,220,0.7)",
  approval: "var(--status-approval)",
  error: "var(--status-error)",
};

/** A tiny line chart of the last 24 hours; flat and dim when nothing happened. */
function Sparkline({ values, tone }: { values: number[]; tone: Tone }) {
  const id = useId();
  const max = Math.max(...values, 0);
  const w = 100;
  const h = 24;
  const pts = values.map((v, i) => [
    (i / Math.max(1, values.length - 1)) * w,
    max === 0 ? h - 1.5 : h - 1.5 - (v / max) * (h - 4),
  ]);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
  const stroke = max === 0 ? "rgba(233,228,220,0.16)" : TONE_STROKE[tone];
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className="mt-[5px] h-[13px] w-full overflow-visible"
      aria-hidden
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity={max === 0 ? 0 : 0.28} />
          <stop offset="100%" stopColor={stroke} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${line}L${w},${h}L0,${h}Z`} fill={`url(#${id})`} />
      <path
        d={line}
        fill="none"
        stroke={stroke}
        strokeWidth={1.4}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function Metric({
  label,
  value,
  tone,
  icon: Icon,
  trend,
}: {
  label: string;
  value: number;
  tone: Tone;
  icon: LucideIcon;
  trend: number[];
}) {
  const quiet = value === 0;
  return (
    <div className="min-w-0 rounded-[8px] bg-white/[0.035] px-[9px] pt-[7px] pb-[6px]">
      <div className="flex items-center gap-[5px] text-[#e9e4dc]/55">
        <Icon className={cn("size-[9px] shrink-0", !quiet && TONE_TEXT[tone])} strokeWidth={2.2} />
        <span className="truncate text-[7.5px] font-medium tracking-[0.07em] uppercase">
          {label}
        </span>
      </div>
      <div
        className={cn(
          "mt-[3px] font-display text-[22px] leading-none font-semibold tracking-[-0.03em] tabular-nums",
          quiet ? "text-[#e9e4dc]/45" : TONE_TEXT[tone],
        )}
      >
        <AnimatedNumber value={value} />
      </div>
      <Sparkline values={trend} tone={tone} />
    </div>
  );
}

const timeOf = (d: Date) => d.toLocaleTimeString("ru", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

/**
 * Wall-clock time, ticking every second on the client. The text node is
 * written directly: a second hand is no reason to re-render React.
 */
/** Whole seconds left until `iso` (0 once it has passed), ticking every second. */
function useSecondsUntil(iso: string | null) {
  const target = iso ? Date.parse(iso) : 0;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!target) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= target) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [target]);
  return target ? Math.max(0, Math.ceil((target - now) / 1000)) : 0;
}

function Clock({ initial }: { initial: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [first] = useState(() => timeOf(new Date(initial)));
  useEffect(() => {
    const tick = () => {
      if (ref.current) ref.current.textContent = timeOf(new Date());
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <span ref={ref} className="font-mono text-[9px] text-[#e9e4dc]/50 tabular-nums" suppressHydrationWarning>
      {first}
    </span>
  );
}

/**
 * The team board on the office TV. Every value comes from the live
 * snapshot (SQLite); empty states say so plainly instead of inventing work.
 */
export const CommandBoard = memo(function CommandBoard({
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
  const wait = useSecondsUntil(data.llmLimitUntil);
  const limit = wait > 0 ? `Лимит Gemini, продолжу через ${wait} с` : null;
  const alert = limit ?? data.errors[0]?.message ?? data.warnings[0]?.message ?? null;
  const alertIsError = !limit && data.errors.length > 0;
  const tasks = data.workingTasks.slice(0, compact ? 4 : alert ? 2 : 3);
  const more = data.workingTasks.length - tasks.length;

  return (
    <div
      data-testid="wall-screen"
      className={cn(
        "relative overflow-hidden text-[#e9e4dc]",
        compact ? "size-full rounded-[10px]" : "rounded-[3px]",
        "bg-[radial-gradient(130%_90%_at_15%_0%,#14201b_0%,#0c1110_55%,#090c0b_100%)]",
      )}
      style={compact ? undefined : { width: BOARD_W, height: BOARD_H }}
    >
      <div
        className={cn("relative flex flex-col px-[16px] py-[12px]", compact ? "w-full" : "")}
        style={compact ? undefined : { zoom: ZOOM, width: DESIGN_W, height: DESIGN_H }}
      >
        {/* header */}
        <div className="flex h-[14px] items-center justify-between">
          <div className="flex items-center gap-[7px]">
            <span className="relative flex size-[6px]">
              <span className="absolute inset-0 rounded-full bg-status-working motion-safe:animate-ping motion-safe:[animation-duration:2.4s]" />
              <span className="relative size-[6px] rounded-full bg-status-working" />
            </span>
            <span className="font-display text-[10.5px] font-semibold tracking-[0.12em] uppercase">
              Табло команды
            </span>
            {demo && (
              <span className="rounded-[3px] bg-status-approval px-[5px] py-px text-[7.5px] font-bold tracking-wider text-black/80">
                ДЕМО
              </span>
            )}
          </div>
          <Clock initial={generatedAt} />
        </div>

        {/* four numbers */}
        <div className={cn("mt-[9px] grid gap-[7px]", compact ? "grid-cols-2" : "grid-cols-4")}>
          <Metric label="В работе" value={data.workingTasks.length} tone="working" icon={Activity} trend={data.trends.working} />
          <Metric label="В очереди" value={data.queuedCount} tone="neutral" icon={Layers} trend={data.trends.queued} />
          <Metric label="Ждут решения" value={data.pendingApprovals} tone="approval" icon={Hand} trend={data.trends.approvals} />
          <Metric label="Ошибки за 24 ч" value={data.failedLast24h} tone="error" icon={TriangleAlert} trend={data.trends.failed} />
        </div>

        {/* running tasks */}
        <div className="mt-[9px] min-h-0 flex-1">
          <div className="mb-[4px] text-[7.5px] leading-none font-medium tracking-[0.07em] text-[#e9e4dc]/50 uppercase">
            Сейчас выполняется
          </div>
          <AnimatePresence initial={false} mode="popLayout">
            {tasks.map((t) => {
              const def = t.agentId ? getAgentDefinition(t.agentId) : undefined;
              return (
                <motion.div
                  key={t.id}
                  layout
                  initial={{ opacity: 0, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35, ease: ease.out }}
                  className="grid h-[16px] grid-cols-[58px_minmax(0,1fr)] items-center gap-[8px]"
                >
                  <span className="flex min-w-0 items-center gap-[5px]">
                    <span
                      className="size-[5px] shrink-0 rounded-full"
                      style={{ background: def?.appearance.accent ?? "#8a8a8a" }}
                    />
                    <span className="truncate font-display text-[9.5px] font-semibold">
                      {t.agentName ?? "Координатор"}
                    </span>
                  </span>
                  {/* the bar follows the title directly, no gap across the board */}
                  <span className="flex min-w-0 items-center gap-[7px]">
                    <span className="min-w-0 truncate text-[9.5px] text-[#e9e4dc]/80">{t.title}</span>
                    <span className="h-[2px] w-[52px] shrink-0 overflow-hidden rounded-full bg-white/[0.08]">
                      <motion.span
                        className="block h-full origin-left rounded-full bg-status-working"
                        initial={false}
                        animate={{ scaleX: t.progress / 100 }}
                        transition={{ duration: 0.8, ease: ease.out }}
                      />
                    </span>
                    <span className="shrink-0 font-mono text-[8.5px] text-[#e9e4dc]/55 tabular-nums">
                      {t.progress}%
                    </span>
                  </span>
                </motion.div>
              );
            })}
          </AnimatePresence>
          {more > 0 && (
            <div className="grid h-[14px] grid-cols-[58px_minmax(0,1fr)] items-center gap-[8px] text-[8.5px] text-[#e9e4dc]/50">
              <span />
              <span>ещё {more}</span>
            </div>
          )}
          {tasks.length === 0 && (
            <p className="text-[9.5px] leading-snug text-[#e9e4dc]/55">
              Активных задач нет — агенты ждут заданий.
            </p>
          )}
        </div>

        {/* only when there is something to say */}
        {alert && (
          <div
            className={cn(
              "mt-[4px] flex items-center gap-[5px] truncate text-[8.5px]",
              alertIsError ? "text-status-error/90" : "text-status-approval/90",
            )}
          >
            <TriangleAlert className="size-[9px] shrink-0" strokeWidth={2.2} />
            <span className="truncate" data-testid={limit ? "board-llm-limit" : undefined}>{alert}</span>
          </div>
        )}
      </div>

      {/* glass: a faint mirrored room and a diagonal sheen */}
      {!compact && (
        <>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-[0.07] mix-blend-screen blur-[6px]"
            style={{ backgroundImage: "url(/office/poster.webp)", transform: "scaleY(-1) scale(1.15)" }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(112deg,rgba(255,255,255,0.07)_0%,rgba(255,255,255,0.015)_30%,transparent_31%,transparent_100%)]"
          />
        </>
      )}
    </div>
  );
});
