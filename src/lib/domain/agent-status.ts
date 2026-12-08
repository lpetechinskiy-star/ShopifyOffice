import { z } from "zod";

/**
 * What the office shows for an agent. It is derived from real task and
 * approval rows — never stored — so an agent can only look "working" while it
 * actually has a task in status "working".
 */
export const AGENT_ACTIVITIES = ["working", "waiting_approval", "queued", "error", "idle", "disabled"] as const;
export const AgentActivitySchema = z.enum(AGENT_ACTIVITIES);
export type AgentActivity = z.infer<typeof AgentActivitySchema>;

export const AGENT_ACTIVITY_LABEL: Record<AgentActivity, string> = {
  working: "Working",
  waiting_approval: "Waiting Approval",
  queued: "Queued",
  error: "Needs attention",
  idle: "Idle",
  disabled: "Disabled",
};

export interface AgentActivityInput {
  enabled: boolean;
  workingTasks: number;
  queuedTasks: number;
  waitingApprovalTasks: number;
  pendingApprovals: number;
  /** Status of the most recently finished task, if any */
  lastFinishedStatus: string | null;
}

export function deriveAgentActivity(input: AgentActivityInput): AgentActivity {
  // Real work in progress always wins, even if the agent was disabled
  // after the task started.
  if (input.workingTasks > 0) return "working";
  if (input.waitingApprovalTasks > 0 || input.pendingApprovals > 0) return "waiting_approval";
  if (!input.enabled) return "disabled";
  if (input.queuedTasks > 0) return "queued";
  if (input.lastFinishedStatus === "failed" || input.lastFinishedStatus === "interrupted") return "error";
  return "idle";
}
