import { cn } from "@/lib/utils";
import { AGENT_ACTIVITY_LABEL, type AgentActivity } from "@/lib/domain/agent-status";
import { TASK_STATUS_LABEL, type TaskStatus } from "@/lib/domain/task";
import { StatusDot, activityTone, type DotTone } from "@/components/common/status-dot";

const TASK_TONE: Record<TaskStatus, DotTone> = {
  pending: "neutral",
  queued: "info",
  running: "ok",
  completed: "ok",
  waiting_approval: "warning",
  failed: "error",
  cancelled: "neutral",
};

const PILL: Record<DotTone, string> = {
  ok: "bg-status-working/12 text-status-working",
  warning: "bg-status-approval/12 text-status-approval",
  error: "bg-status-error/12 text-status-error",
  info: "bg-status-queued/12 text-status-queued",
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
  return <Pill tone={TASK_TONE[status]} label={TASK_STATUS_LABEL[status]} pulse={status === "running"} className={className} />;
}
