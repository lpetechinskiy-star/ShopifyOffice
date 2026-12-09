import { db } from "@/lib/db";

export type LogLevel = "debug" | "info" | "warn" | "error";

function stringify(data: unknown): string | null {
  if (data === undefined) return null;
  try {
    return JSON.stringify(data).slice(0, 20_000);
  } catch {
    return String(data).slice(0, 20_000);
  }
}

/** Persist a task log line (and mirror it to stdout for the worker console). */
export async function taskLog(taskId: string, level: LogLevel, message: string, data?: unknown): Promise<void> {
  const line = `[task ${taskId.slice(-6)}] ${level.toUpperCase()} ${message}`;
  if (level === "error") console.error(line);
  else if (level !== "debug") console.log(line);
  try {
    await db.taskLog.create({ data: { taskId, level, message: message.slice(0, 2000), data: stringify(data) } });
  } catch (err) {
    console.error("[log] failed to persist task log", err);
  }
}

export async function systemEvent(
  level: "info" | "warn" | "error",
  scope: string,
  message: string,
  data?: unknown,
): Promise<void> {
  console[level === "error" ? "error" : "log"](`[${scope}] ${message}`);
  try {
    await db.systemEvent.create({ data: { level, scope, message: message.slice(0, 2000), data: stringify(data) } });
  } catch (err) {
    console.error("[log] failed to persist system event", err);
  }
}
