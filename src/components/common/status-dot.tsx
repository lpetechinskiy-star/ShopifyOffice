import { cn } from "@/lib/utils";
import type { HealthState, OverallState } from "@/lib/domain/health";
import type { AgentActivity } from "@/lib/domain/agent-status";

export type DotTone = "ok" | "warning" | "error" | "neutral" | "info";

export function healthTone(state: HealthState | OverallState | undefined): DotTone {
  switch (state) {
    case "ok":
    case "operational":
      return "ok";
    case "warning":
    case "degraded":
      return "warning";
    case "offline":
    case "error":
    case "down":
      return "error";
    default:
      return "neutral";
  }
}

export function activityTone(activity: AgentActivity): DotTone {
  switch (activity) {
    case "working":
      return "ok";
    case "waiting_approval":
      return "warning";
    case "queued":
      return "info";
    case "error":
      return "error";
    default:
      return "neutral";
  }
}

const TONE_CLASS: Record<DotTone, string> = {
  ok: "bg-status-working",
  warning: "bg-status-approval",
  error: "bg-status-error",
  info: "bg-status-queued",
  neutral: "bg-status-idle",
};

export function StatusDot({ tone, pulse = false, className }: { tone: DotTone; pulse?: boolean; className?: string }) {
  return (
    <span className={cn("relative inline-flex size-2 shrink-0", className)} aria-hidden>
      {pulse && <span className={cn("absolute inset-0 rounded-full animate-pulse-ring", TONE_CLASS[tone])} />}
      <span className={cn("relative inline-flex size-full rounded-full", TONE_CLASS[tone])} />
    </span>
  );
}
