import { cn } from "@/lib/utils";
import { AGENT_ACTIVITY_LABEL, type AgentActivity } from "@/lib/domain/agent-status";
import { TASK_STATUS_LABEL, type TaskStatus } from "@/lib/domain/task";
import { StatusDot, activityTone, type DotTone } from "@/components/common/status-dot";

const TASK_TONE: Record<TaskStatus, DotTone> = {
  idle: "neutral",
  queued: "info",
  working: "ok",
  completed: "ok",
  waiting_approval: "warning",
  failed: "error",
  cancelled: "neutral",
  interrupted: "warning",
};

const PILL: Record<DotTone, string> = {
  ok: "bg-[oklch(0.96_0.03_158)] text-[oklch(0.42_0.1_158)]",
  warning: "bg-[oklch(0.965_0.045_85)] text-[oklch(0.47_0.1_65)]",
  error: "bg-[oklch(0.965_0.025_20)] text-[oklch(0.5_0.17_22)]",
  info: "bg-[oklch(0.96_0.025_250)] text-[oklch(0.45_0.12_255)]",
  neutral: "bg-muted text-muted-foreground",
};

function Pill({ tone, label, pulse, className }: { tone: DotTone; label: string; pulse?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1.5 rounded-full px-2 text-[11px] font-medium whitespace-nowrap",
        PILL[tone],
        className,
      )}
    >
      <StatusDot tone={tone} pulse={pulse} className="size-1.5" />
      {label}
    </span>
  );
}

export function ActivityBadge({ activity, className }: { activity: AgentActivity; className?: string }) {
  return (
    <Pill
      tone={activityTone(activity)}
      label={AGENT_ACTIVITY_LABEL[activity]}
      pulse={activity === "working"}
      className={className}
    />
  );
}

export function TaskStatusBadge({ status, className }: { status: TaskStatus; className?: string }) {
  return <Pill tone={TASK_TONE[status]} label={TASK_STATUS_LABEL[status]} pulse={status === "working"} className={className} />;
}
