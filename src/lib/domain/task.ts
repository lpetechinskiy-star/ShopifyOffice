import { z } from "zod";

/**
 * Task lifecycle.
 * pending          — waits for dependencies
 * queued           — ready, waits for a free worker slot
 * running          — claimed by the worker (lease + heartbeat)
 * waiting_approval — waits for a decision in the Approval Center
 * completed / failed / cancelled — final
 */
export const TASK_STATUSES = [
  "pending",
  "queued",
  "running",
  "waiting_approval",
  "completed",
  "failed",
  "cancelled",
] as const;

export const TaskStatusSchema = z.enum(TASK_STATUSES);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export const ACTIVE_TASK_STATUSES = ["pending", "queued", "running", "waiting_approval"] as const satisfies readonly TaskStatus[];
export const FINISHED_TASK_STATUSES = ["completed", "failed", "cancelled"] as const satisfies readonly TaskStatus[];

export function isFinished(status: string): boolean {
  return (FINISHED_TASK_STATUSES as readonly string[]).includes(status);
}

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  pending: "Ждёт очереди",
  queued: "В очереди",
  running: "Выполняется",
  waiting_approval: "Ждёт решения",
  completed: "Готово",
  failed: "Ошибка",
  cancelled: "Отменена",
};

export const TaskPrioritySchema = z.number().int().min(0).max(3);
export const TASK_PRIORITY_LABEL = ["Низкий", "Обычный", "Высокий", "Срочный"] as const;

/** Parse a status string coming from SQLite; unknown values are surfaced, not hidden. */
export function parseTaskStatus(value: string): TaskStatus {
  const r = TaskStatusSchema.safeParse(value);
  if (!r.success) throw new Error(`Неизвестный статус задачи в базе: "${value}"`);
  return r.data;
}
