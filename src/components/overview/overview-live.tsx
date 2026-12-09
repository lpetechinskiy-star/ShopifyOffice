"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  OctagonAlert,
  Workflow,
} from "lucide-react";
import type { OfficeSnapshot, WorkflowSummary } from "@/lib/data/types";
import { getAgentDefinition } from "@/lib/agents/registry";
import { formatRelative } from "@/lib/format";
import { AmbientBackdrop } from "@/components/layout/page-header";
import { cn } from "@/lib/utils";
import { duration, ease, fadeUp, stagger } from "@/lib/motion";
import { AnimatedNumber } from "@/components/motion/animated-number";
import {
  DemoToggle,
  FeedNotices,
  OfficeSkeleton,
  useOfficeFeed,
} from "@/components/office/office-live";
import { OfficeStage, statusLine } from "@/components/office3d/office-stage";
import { AgentPortrait } from "@/components/office3d/agent-portrait";
import { MissionForm } from "@/components/overview/mission-form";
import { SystemBar } from "@/components/overview/system-bar";
import {
  ActivityBadge,
  TaskStatusBadge,
} from "@/components/common/status-badge";
import { StatusDot, activityTone } from "@/components/common/status-dot";

/* ------------------------------------------------------------------ */
/* Editorial header                                                    */
/* ------------------------------------------------------------------ */

function Headline({ snapshot }: { snapshot: OfficeSnapshot | null }) {
  const working =
    snapshot?.agents.filter((a) => a.activity === "working").length ?? 0;
  const enabled =
    snapshot?.agents.filter((a) => a.activity !== "disabled").length ?? 6;
  const approvals = snapshot?.screen.pendingApprovals ?? 0;
  const queued = snapshot?.screen.queuedCount ?? 0;

  let title: React.ReactNode = "Команда готова к миссии";
  let lede =
    "Активных задач нет. Опишите цель — оркестратор составит план и раздаст шаги агентам.";
  if (working > 0) {
    title = (
      <>
        Команда в работе — <span className="text-brand">{working}</span>
        <span className="text-muted-foreground/60"> из {enabled}</span>
      </>
    );
    lede = `Сейчас выполняется задач: ${working}${queued ? `, в очереди: ${queued}` : ""}. Все статусы ниже — живые данные из локальной базы.`;
  } else if (approvals > 0) {
    title = "Команда ждёт вашего решения";
    lede = `Решений на подтверждение: ${approvals}. Без вашего согласия агенты не выполняют внешних действий.`;
  } else if (queued > 0) {
    title = "Задачи ждут исполнителя";
    lede = `В очереди: ${queued}. Запустите worker, чтобы агенты взяли их в работу.`;
  }

  const today = new Date().toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return (
    <div className="min-w-0">
      <div className="mb-3 flex items-center gap-2 text-[11.5px] tracking-[0.14em] text-muted-foreground/70 uppercase">
        <span>Overview</span>
        <span className="h-px w-6 bg-white/15" aria-hidden />
        <span suppressHydrationWarning>{today}</span>
      </div>
      <h1 className="font-display text-[clamp(30px,3.4vw,46px)] leading-[1.02] font-semibold tracking-[-0.035em] text-balance">
        {title}
      </h1>
      <p className="mt-3 max-w-[560px] text-[14px] leading-relaxed text-muted-foreground">
        {lede}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Metric strip                                                        */
/* ------------------------------------------------------------------ */

function Metric({
  id,
  label,
  value,
  of,
  note,
  tone = "neutral",
  demo,
}: {
  id: string;
  label: string;
  value: number;
  of?: number;
  note: string;
  tone?: "brand" | "warn" | "neutral";
  demo: boolean;
}) {
  return (
    <motion.div
      variants={fadeUp}
      data-testid={`kpi-${id}`}
      className="relative min-w-0 py-4 pr-4 md:px-5 md:first:pl-0"
    >
      <div className="flex items-center gap-2 text-[11px] tracking-[0.12em] text-muted-foreground/75 uppercase">
        {label}
        {demo && (
          <span className="rounded-[3px] bg-status-approval/15 px-1 text-[9px] font-semibold tracking-wider text-status-approval">
            DEMO
          </span>
        )}
      </div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <AnimatedNumber
          value={value}
          className={cn(
            "font-display text-[34px] leading-none font-medium tracking-[-0.03em] tabular-nums",
            tone === "brand" && value > 0 && "text-brand",
            tone === "warn" && value > 0 && "text-status-approval",
          )}
        />
        {of !== undefined && (
          <span className="font-display text-[17px] text-muted-foreground/60 tabular-nums">
            / {of}
          </span>
        )}
      </div>
      <div className="mt-1.5 truncate text-[12px] text-muted-foreground">
        {note}
      </div>
    </motion.div>
  );
}

function MetricStrip({ snapshot }: { snapshot: OfficeSnapshot }) {
  const k = snapshot.kpis;
  const healthy = k.healthyComponents === k.totalComponents;
  return (
    <motion.div
      data-testid="kpi-row"
      variants={stagger(0.05)}
      initial="hidden"
      animate="show"
      className="grid grid-cols-2 divide-white/[0.06] border-y border-white/[0.06] md:grid-cols-3 md:divide-x xl:grid-cols-5"
    >
      <Metric
        id="active-agents"
        label="Агенты в работе"
        value={k.activeAgents}
        of={k.enabledAgents}
        note={
          k.activeAgents
            ? "выполняют задачи сейчас"
            : "сейчас никто не работает"
        }
        tone="brand"
        demo={snapshot.demo}
      />
      <Metric
        id="tasks-today"
        label="Задачи сегодня"
        value={k.tasksToday}
        note={
          k.failedToday ? `с ошибкой: ${k.failedToday}` : "создано с полуночи"
        }
        demo={snapshot.demo}
      />
      <Metric
        id="completed"
        label="Завершено"
        value={k.completedToday}
        note={`сегодня · всего ${k.completedTotal}`}
        demo={snapshot.demo}
      />
      <Metric
        id="approvals"
        label="Ждут решения"
        value={snapshot.screen.pendingApprovals}
        note="подтверждения в Approval Center"
        tone="warn"
        demo={snapshot.demo}
      />
      <Metric
        id="health"
        label="Система"
        value={k.healthyComponents}
        of={k.totalComponents}
        note={
          healthy ? "все компоненты в порядке" : "есть компоненты без ответа"
        }
        tone={healthy ? "brand" : "warn"}
        demo={snapshot.demo}
      />
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Lower panels                                                        */
/* ------------------------------------------------------------------ */

function PanelTitle({
  children,
  href,
  action,
}: {
  children: React.ReactNode;
  href?: string;
  action?: string;
}) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="font-display text-[15px] font-semibold tracking-[-0.01em]">
        {children}
      </h2>
      {href && (
        <Link
          href={href}
          className="inline-flex items-center gap-0.5 text-[12px] text-muted-foreground transition-colors hover:text-foreground"
        >
          {action} <ArrowUpRight className="size-3" />
        </Link>
      )}
    </div>
  );
}

function CurrentMission({ workflows }: { workflows: WorkflowSummary[] }) {
  const active = workflows.find(
    (w) =>
      w.status === "running" ||
      w.status === "queued" ||
      w.status === "waiting_approval",
  );
  return (
    <div className="rounded-[18px] border border-white/[0.06] bg-[linear-gradient(180deg,oklch(1_0_0/0.025),transparent)] p-5">
      <PanelTitle href="/tasks" action="Все задачи">
        Текущая миссия
      </PanelTitle>
      {active ? (
        <Link
          href={`/tasks/${active.id}`}
          className="group block rounded-[12px] border border-white/[0.06] bg-black/20 p-3.5 transition-colors hover:border-white/[0.12]"
        >
          <div className="flex items-start justify-between gap-3">
            <span className="text-[14px] leading-snug font-medium">
              {active.title}
            </span>
            <TaskStatusBadge status={active.status} />
          </div>
          <div className="mt-3 flex items-center gap-3">
            <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/[0.06]">
              <motion.div
                className="h-full rounded-full bg-brand"
                initial={false}
                animate={{ width: `${active.progress}%` }}
                transition={{ duration: duration.slow, ease: ease.out }}
              />
            </div>
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
              шаг {active.doneSteps}/{active.steps}
            </span>
          </div>
        </Link>
      ) : (
        <div className="flex items-start gap-3 rounded-[12px] border border-dashed border-white/[0.08] p-3.5 text-[13px] text-muted-foreground">
          <Workflow className="mt-0.5 size-4 shrink-0" strokeWidth={1.6} />
          Активной миссии нет. Новая миссия появится здесь с прогрессом по
          шагам.
        </div>
      )}
      <MissionForm className="mt-4 border-0 bg-transparent p-0 shadow-none" />
    </div>
  );
}

function Roster({ snapshot }: { snapshot: OfficeSnapshot }) {
  return (
    <div className="rounded-[18px] border border-white/[0.06] p-5">
      <PanelTitle href="/agents" action="Агенты">
        Команда
      </PanelTitle>
      <ul className="-mx-2">
        {snapshot.agents.map((a) => {
          const def = getAgentDefinition(a.id)!;
          return (
            <li key={a.id}>
              <Link
                href={`/agents/${a.id}`}
                className="flex items-center gap-3 rounded-[12px] px-2 py-2 transition-colors hover:bg-white/[0.03]"
              >
                <span className="relative">
                  <AgentPortrait id={a.id} className="size-10" />
                  <StatusDot
                    tone={activityTone(a.activity)}
                    pulse={a.activity === "working"}
                    className="absolute -right-0.5 -bottom-0.5 ring-2 ring-background"
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-[14px] font-semibold">
                      {def.name}
                    </span>
                    <span className="truncate text-[12px] text-muted-foreground/70">
                      {def.role}
                    </span>
                  </div>
                  <div className="truncate text-[12.5px] text-muted-foreground">
                    {statusLine(a, "Нет активной задачи")}
                  </div>
                </div>
                {a.activeTask ? (
                  <span className="font-mono text-[11px] text-status-working tabular-nums">
                    {a.activeTask.progress}%
                  </span>
                ) : (
                  <ActivityBadge activity={a.activity} />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Activity({ snapshot }: { snapshot: OfficeSnapshot }) {
  const items = [
    ...snapshot.screen.recentCompleted.map((t) => ({
      id: `t-${t.id}`,
      kind: "done" as const,
      title: t.title,
      meta: t.agentName ?? "Orchestrator",
      at: t.completedAt ?? t.createdAt,
      href: `/tasks/${t.id}`,
    })),
    ...snapshot.screen.errors.map((e) => ({
      id: `e-${e.id}`,
      kind: "error" as const,
      title: e.message,
      meta: e.source,
      at: e.at,
      href: "/tasks?status=failed",
    })),
    ...snapshot.workflows.map((w) => ({
      id: `w-${w.id}`,
      kind: "mission" as const,
      title: w.title,
      meta: "Миссия создана",
      at: w.createdAt,
      href: `/tasks/${w.id}`,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6);
  return (
    <div className="rounded-[18px] border border-white/[0.06] p-5">
      <PanelTitle href="/tasks" action="Журнал">
        Последние события
      </PanelTitle>
      {items.length === 0 ? (
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Событий пока нет. Здесь появятся завершённые задачи, ошибки и новые
          миссии.
        </p>
      ) : (
        <ol className="relative space-y-3.5 before:absolute before:top-1.5 before:bottom-1.5 before:left-[5px] before:w-px before:bg-white/[0.07]">
          {items.map((it) => (
            <li key={it.id} className="relative pl-6">
              <span
                className={cn(
                  "absolute top-[5px] left-0 size-[11px] rounded-full border-2 border-background",
                  it.kind === "done"
                    ? "bg-status-working"
                    : it.kind === "error"
                      ? "bg-status-error"
                      : "bg-bronze",
                )}
              />
              <Link
                href={it.href}
                className="block min-w-0 hover:text-foreground"
              >
                <div className="flex items-center gap-1.5 truncate text-[13px]">
                  {it.kind === "error" ? (
                    <OctagonAlert className="size-3 shrink-0 text-status-error" />
                  ) : it.kind === "done" ? (
                    <CircleCheck className="size-3 shrink-0 text-status-working" />
                  ) : null}
                  <span className="truncate">{it.title}</span>
                </div>
                <div
                  className="mt-0.5 text-[11.5px] text-muted-foreground"
                  suppressHydrationWarning
                >
                  {it.meta} · {formatRelative(it.at)}
                </div>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page body                                                           */
/* ------------------------------------------------------------------ */

export function OverviewLive({ initial }: { initial: OfficeSnapshot | null }) {
  const feed = useOfficeFeed(initial);
  const { snapshot, demo, live } = feed;
  const reduce = useReducedMotion();

  return (
    <motion.div
      variants={stagger(0.08)}
      initial={reduce ? false : "hidden"}
      animate="show"
      className="space-y-6"
    >
      <motion.div
        variants={fadeUp}
        className="relative isolate flex flex-wrap items-end justify-between gap-x-8 gap-y-4"
      >
        <AmbientBackdrop focus={[0.76, 0.3]} intensity={0.6} className="-bottom-6" />
        <Headline snapshot={snapshot} />
        <div className="flex items-center gap-4 pb-1">
          <DemoToggle feed={feed} />
          <a
            href="#mission"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-brand px-4 text-[13px] font-medium text-primary-foreground shadow-[0_8px_24px_-10px_oklch(0.79_0.155_128/0.7)] transition-transform hover:-translate-y-px"
          >
            Новая миссия <ArrowRight className="size-3.5" />
          </a>
        </div>
      </motion.div>

      <FeedNotices feed={feed} />

      {snapshot && (
        <motion.div variants={fadeUp}>
          <MetricStrip snapshot={snapshot} />
        </motion.div>
      )}

      <motion.div
        variants={fadeUp}
        className={cn(!demo && live.error && live.data && "opacity-70")}
      >
        {snapshot ? (
          <OfficeStage snapshot={snapshot} roster={false} />
        ) : (
          !live.error && <OfficeSkeleton />
        )}
      </motion.div>

      {snapshot && (
        <motion.div
          variants={fadeUp}
          id="mission"
          className="grid scroll-mt-6 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,0.9fr)]"
        >
          <CurrentMission workflows={snapshot.workflows} />
          <Roster snapshot={snapshot} />
          <div className="flex flex-col gap-4">
            <Activity snapshot={snapshot} />
            <SystemBar variant="panel" />
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
