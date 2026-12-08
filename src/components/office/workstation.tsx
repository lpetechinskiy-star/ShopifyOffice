"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Clock, Pause, ShieldAlert, TriangleAlert } from "lucide-react";
import { getAgentDefinition } from "@/lib/agents/registry";
import type { AgentOverview } from "@/lib/data/types";
import { cn } from "@/lib/utils";
import { AgentFigure } from "@/components/office/agent-figure";
import { ActivityBadge } from "@/components/common/status-badge";

function Bubble({ agent }: { agent: AgentOverview }) {
  const reduce = useReducedMotion();
  const content = (() => {
    switch (agent.activity) {
      case "working":
        return (
          <span className="flex items-center gap-[3px] px-0.5" aria-label="Работает">
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="size-1 rounded-full bg-status-working"
                animate={reduce ? undefined : { opacity: [0.3, 1, 0.3] }}
                transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
              />
            ))}
          </span>
        );
      case "waiting_approval":
        return <ShieldAlert className="size-3.5 text-status-approval" aria-label="Ожидает подтверждения" />;
      case "error":
        return <TriangleAlert className="size-3.5 text-status-error" aria-label="Ошибка" />;
      case "queued":
        return <Clock className="size-3.5 text-status-queued" aria-label="В очереди" />;
      case "disabled":
        return <Pause className="size-3.5 text-muted-foreground" aria-label="Отключён" />;
      default:
        return null;
    }
  })();

  return (
    <AnimatePresence>
      {content && (
        <motion.div
          key={agent.activity}
          initial={reduce ? false : { opacity: 0, scale: 0.6, y: 4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.6, y: 4 }}
          transition={{ type: "spring", stiffness: 420, damping: 26 }}
          className="absolute top-[3%] left-[60%] flex h-6 min-w-6 items-center justify-center rounded-full rounded-bl-sm border bg-card px-1.5 shadow-soft"
        >
          {content}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function StatusLine({ agent, tagline }: { agent: AgentOverview; tagline: string }) {
  if (agent.activity === "working" && agent.activeTask) {
    const t = agent.activeTask;
    return (
      <div className="mt-1.5 space-y-1">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="truncate text-foreground/80" title={t.currentStep ?? t.title}>
            {t.currentStep ?? t.title}
          </span>
          <span className="shrink-0 font-mono tabular-nums text-muted-foreground">{t.progress}%</span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-muted">
          <motion.div
            className="h-full rounded-full bg-status-working"
            initial={false}
            animate={{ width: `${t.progress}%` }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          />
        </div>
      </div>
    );
  }
  const text =
    agent.activity === "queued"
      ? `Задач в очереди: ${agent.queuedCount}`
      : agent.activity === "waiting_approval"
        ? `Ждёт вашего решения${agent.pendingApprovals ? ` · ${agent.pendingApprovals}` : ""}`
        : agent.activity === "error"
          ? "Последняя задача завершилась ошибкой"
          : agent.activity === "disabled"
            ? "Агент отключён в настройках"
            : tagline;
  return <p className="mt-1.5 truncate text-[11px] leading-[19px] text-muted-foreground">{text}</p>;
}

export function Workstation({ agent, className }: { agent: AgentOverview; className?: string }) {
  const def = getAgentDefinition(agent.id);
  if (!def) return null;
  const working = agent.activity === "working";

  return (
    <Link
      href={`/agents/${agent.id}`}
      data-testid={`workstation-${agent.id}`}
      data-activity={agent.activity}
      className={cn("group relative block rounded-2xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40", className)}
      aria-label={`${def.name}, ${def.role}: открыть страницу агента`}
    >
      <div className="relative mx-auto max-w-[228px] transition-transform duration-300 ease-out group-hover:-translate-y-1">
        <AgentFigure id={agent.id} appearance={def.appearance} working={working} dimmed={agent.activity === "disabled"} />
        <Bubble agent={agent} />
      </div>
      <div
        className={cn(
          "relative z-10 mx-auto -mt-1 max-w-[244px] rounded-xl border bg-card/95 px-3 py-2 shadow-soft backdrop-blur transition-shadow duration-300 group-hover:shadow-lift",
          working && "border-[oklch(0.85_0.06_158)]",
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold leading-tight">{def.name}</div>
            <div className="truncate text-[11px] text-muted-foreground">{def.role}</div>
          </div>
          <ActivityBadge activity={agent.activity} />
        </div>
        <StatusLine agent={agent} tagline={def.tagline} />
      </div>
    </Link>
  );
}
