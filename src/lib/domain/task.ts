import { z } from "zod";

/**
 * Task lifecycle. "interrupted" marks work that was running when the app or
 * worker stopped; it can be safely re-queued by the user.
 */
export const TASK_STATUSES = [
  "idle",
  "queued",
  "working",
  "completed",
  "waiting_approval",
  "failed",
  "cancelled",
  "interrupted",
] as const;

export const TaskStatusSchema = z.enum(TASK_STATUSES);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export const ACTIVE_TASK_STATUSES = ["queued", "working", "waiting_approval"] as const satisfies readonly TaskStatus[];
export const FINISHED_TASK_STATUSES = ["completed", "failed", "cancelled", "interrupted"] as const satisfies readonly TaskStatus[];

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  idle: "Idle",
  queued: "Queued",
  working: "Working",
  completed: "Completed",
  waiting_approval: "Waiting Approval",
  failed: "Failed",
  cancelled: "Cancelled",
  interrupted: "Interrupted",
};

export const TaskPrioritySchema = z.number().int().min(0).max(3);
export const TASK_PRIORITY_LABEL = ["Low", "Normal", "High", "Urgent"] as const;

/** Parse a status string coming from SQLite; unknown values are surfaced, not hidden. */
export function parseTaskStatus(value: string): TaskStatus {
  const r = TaskStatusSchema.safeParse(value);
  if (!r.success) throw new Error(`Unknown task status in database: "${value}"`);
  return r.data;
}
