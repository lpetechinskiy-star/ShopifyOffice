import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import type { Task } from "@/generated/prisma/client";
import type { AgentId } from "@/lib/agents/registry";
import { isFinished } from "@/lib/domain/task";
import { taskLog } from "@/server/logging";
import { ensureAgentsSeeded } from "@/lib/agents/seed";

/**
 * SQLite-backed task queue.
 *
 * Guarantees
 * - A task is claimed with a conditional UPDATE (status = 'queued'), so it
 *   can never run twice, even with a double click or two workers.
 * - Dependencies: a task stays "pending" until all prerequisites completed.
 *   If a prerequisite fails or is cancelled, dependants are cancelled —
 *   except the orchestrator report, which runs on whatever finished.
 * - One running task per agent (an agent is one employee) and a global
 *   concurrency limit enforced by the worker.
 */

export interface NewTask {
  title: string;
  description?: string;
  kind: string;
  agentId?: AgentId | null;
  input?: unknown;
  parentId?: string | null;
  priority?: number;
  maxAttempts?: number;
  dependsOn?: string[];
  dedupeKey?: string | null;
}

export function dedupeKeyFor(parts: unknown[]): string {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 32);
}

export class DuplicateTaskError extends Error {
  constructor(public readonly existingId: string) {
    super("Такая задача уже выполняется или стоит в очереди");
  }
}

export async function enqueueTask(t: NewTask): Promise<Task> {
  if (t.dedupeKey) {
    const existing = await db.task.findUnique({ where: { dedupeKey: t.dedupeKey } });
    if (existing && !isFinished(existing.status)) throw new DuplicateTaskError(existing.id);
    // A finished task may be repeated: release its key.
    if (existing) await db.task.update({ where: { id: existing.id }, data: { dedupeKey: null } });
  }
  let maxAttempts = t.maxAttempts ?? 3;
  if (t.agentId) await ensureAgentsSeeded();
  if (t.agentId && t.maxAttempts === undefined) {
    const agent = await db.agent.findUnique({ where: { id: t.agentId } });
    maxAttempts = (agent?.maxRetries ?? 2) + 1;
  }
  const task = await db.task.create({
    data: {
      title: t.title,
      description: t.description ?? "",
      kind: t.kind,
      agentId: t.agentId ?? null,
      input: JSON.stringify(t.input ?? {}),
      parentId: t.parentId ?? null,
      priority: t.priority ?? 1,
      maxAttempts,
      dedupeKey: t.dedupeKey ?? null,
      status: t.dependsOn && t.dependsOn.length > 0 ? "pending" : "queued",
      dependsOn: t.dependsOn?.length ? { create: t.dependsOn.map((id) => ({ dependsOnId: id })) } : undefined,
    },
  });
  await taskLog(task.id, "info", task.status === "pending" ? "Создана, ждёт выполнения зависимостей" : "Поставлена в очередь");
  return task;
}

/** Moves pending tasks whose prerequisites are done to "queued"; cascades failures. */
export async function promotePending(): Promise<number> {
  const pending = await db.task.findMany({
    where: { status: "pending" },
    include: { dependsOn: { include: { dependsOn: { select: { id: true, status: true, title: true } } } } },
  });
  let changed = 0;
  for (const t of pending) {
    const deps = t.dependsOn.map((d) => d.dependsOn);
    const allFinished = deps.every((d) => isFinished(d.status));
    const allCompleted = deps.every((d) => d.status === "completed");
    const broken = deps.find((d) => d.status === "failed" || d.status === "cancelled");
    const tolerant = t.kind === "orchestrator.report";
    if (allCompleted || (tolerant && allFinished)) {
      const r = await db.task.updateMany({ where: { id: t.id, status: "pending" }, data: { status: "queued" } });
      if (r.count) {
        changed++;
        await taskLog(t.id, "info", "Зависимости выполнены — задача в очереди");
      }
    } else if (broken && !tolerant) {
      const r = await db.task.updateMany({
        where: { id: t.id, status: "pending" },
        data: { status: "cancelled", error: `Не выполнена зависимость: ${broken.title}`, completedAt: new Date() },
      });
      if (r.count) {
        changed++;
        await taskLog(t.id, "warn", `Отменена: зависимость «${broken.title}» завершилась со статусом ${broken.status}`);
      }
    }
  }
  return changed;
}

/**
 * Atomically claims the best runnable task. Returns null when nothing can
 * run (respecting per-agent exclusivity and disabled agents).
 */
export async function claimNextTask(workerId: string): Promise<Task | null> {
  const now = new Date();
  const [candidates, running, agents] = await Promise.all([
    db.task.findMany({
      where: {
        status: "queued",
        cancelRequested: false,
        kind: { not: "orchestrator.workflow" },
        OR: [{ nextRunAt: null }, { nextRunAt: { lte: now } }],
      },
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
      take: 50,
    }),
    db.task.findMany({ where: { status: "running" }, select: { agentId: true } }),
    db.agent.findMany({ select: { id: true, enabled: true } }),
  ]);
  const busy = new Set(running.map((r) => r.agentId).filter(Boolean));
  const disabled = new Set(agents.filter((a) => !a.enabled).map((a) => a.id));
  for (const c of candidates) {
    if (c.agentId && (busy.has(c.agentId) || disabled.has(c.agentId))) continue;
    const claimed = await db.task.updateMany({
      where: { id: c.id, status: "queued" },
      data: {
        status: "running",
        lockedBy: workerId,
        heartbeatAt: now,
        startedAt: c.startedAt ?? now,
        attempts: { increment: 1 },
        error: null,
      },
    });
    if (claimed.count === 1) {
      if (c.parentId) await refreshWorkflow(c.parentId);
      return db.task.findUnique({ where: { id: c.id } });
    }
  }
  return null;
}

export async function completeTask(id: string, result: unknown): Promise<void> {
  const t = await db.task.update({
    where: { id },
    data: {
      status: "completed",
      progress: 100,
      currentStep: null,
      result: JSON.stringify(result ?? null),
      error: null,
      lockedBy: null,
      completedAt: new Date(),
    },
  });
  await taskLog(id, "info", "Задача выполнена");
  if (t.parentId) await refreshWorkflow(t.parentId);
}

/** Failure handling with bounded, exponential-backoff retries. */
export async function failTask(id: string, error: string, retryable: boolean, hint?: string): Promise<"retry" | "failed"> {
  const t = await db.task.findUniqueOrThrow({ where: { id } });
  const message = hint ? `${error}. ${hint}` : error;
  if (retryable && t.attempts < t.maxAttempts) {
    const delay = 15_000 * 2 ** Math.max(0, t.attempts - 1);
    await db.task.update({
      where: { id },
      data: { status: "queued", lockedBy: null, error: message, nextRunAt: new Date(Date.now() + delay), currentStep: `Повтор через ${Math.round(delay / 1000)} с` },
    });
    await taskLog(id, "warn", `Временная ошибка, попытка ${t.attempts}/${t.maxAttempts}: ${message}. Повтор через ${Math.round(delay / 1000)} с`);
    return "retry";
  }
  await db.task.update({
    where: { id },
    data: { status: "failed", lockedBy: null, error: message, completedAt: new Date(), currentStep: null },
  });
  await taskLog(id, "error", `Задача завершилась с ошибкой: ${message}`);
  if (t.parentId) await refreshWorkflow(t.parentId);
  return "failed";
}

export async function markCancelled(id: string, reason = "Отменена пользователем"): Promise<void> {
  const t = await db.task.update({
    where: { id },
    data: { status: "cancelled", lockedBy: null, error: reason, completedAt: new Date(), currentStep: null, cancelRequested: false },
  });
  await taskLog(id, "warn", reason);
  if (t.parentId) await refreshWorkflow(t.parentId);
}

/** Returns a running task to the queue (worker shutdown) without using up an attempt. */
export async function requeueTask(id: string, reason: string): Promise<void> {
  await db.task.update({
    where: { id },
    data: { status: "queued", lockedBy: null, attempts: { decrement: 1 }, currentStep: reason },
  });
  await taskLog(id, "warn", reason);
}

/**
 * Cancel a task (or a whole workflow). Queued/pending tasks are cancelled at
 * once; running ones get cancelRequested and are aborted by the worker.
 */
export async function cancelTask(id: string): Promise<Task> {
  const t = await db.task.findUnique({ where: { id }, include: { children: true } });
  if (!t) throw new Error("Задача не найдена");
  if (t.kind === "orchestrator.workflow") {
    for (const c of t.children) if (!isFinished(c.status)) await cancelTask(c.id);
    await refreshWorkflow(t.id);
    return db.task.findUniqueOrThrow({ where: { id } });
  }
  if (isFinished(t.status)) return t;
  if (t.status === "running") {
    await db.task.update({ where: { id }, data: { cancelRequested: true } });
    await taskLog(id, "warn", "Запрошена остановка — worker прервёт выполнение");
  } else {
    if (t.status === "waiting_approval") {
      await db.approval.updateMany({ where: { taskId: id, status: "pending" }, data: { status: "rejected", outcome: "Задача отменена до решения", decidedAt: new Date() } });
    }
    await markCancelled(id);
  }
  return db.task.findUniqueOrThrow({ where: { id } });
}

/** Re-runs a failed/cancelled task; dependants cancelled because of it are reopened. */
export async function retryTask(id: string): Promise<Task> {
  const t = await db.task.findUnique({ where: { id }, include: { dependsOn: { include: { dependsOn: true } } } });
  if (!t) throw new Error("Задача не найдена");
  if (t.kind === "orchestrator.workflow") {
    const children = await db.task.findMany({
      where: { parentId: id, status: { in: ["failed", "cancelled"] }, kind: { not: "approval.execute" } },
      include: { dependsOn: true },
    });
    for (const c of children) await reopen(c.id, c.dependsOn.map((d) => d.dependsOnId));
    await refreshWorkflow(id);
    return db.task.findUniqueOrThrow({ where: { id } });
  }
  if (t.status !== "failed" && t.status !== "cancelled") throw new Error("Повторить можно только завершившуюся с ошибкой или отменённую задачу");
  if (t.kind === "approval.execute") throw new Error("Действие подтверждения нельзя повторить — агент подготовит новое");
  await reopen(id, t.dependsOn.map((d) => d.dependsOnId));
  if (t.parentId) await refreshWorkflow(t.parentId);
  return db.task.findUniqueOrThrow({ where: { id } });
}

async function reopen(id: string, depIds: string[]) {
  const deps = depIds.length ? await db.task.findMany({ where: { id: { in: depIds } }, select: { status: true } }) : [];
  const ready = deps.every((d) => d.status === "completed");
  await db.task.update({
    where: { id },
    data: { status: ready ? "queued" : "pending", attempts: 0, error: null, nextRunAt: null, completedAt: null, progress: 0, currentStep: null, cancelRequested: false, lockedBy: null },
  });
  await taskLog(id, "info", "Повторный запуск по запросу пользователя");
  // Reopen dependants that were cancelled only because of this task.
  const dependants = await db.taskDependency.findMany({ where: { dependsOnId: id }, include: { task: true } });
  for (const d of dependants) {
    if (d.task.status === "cancelled" && d.task.error?.startsWith("Не выполнена зависимость")) {
      await db.task.update({ where: { id: d.taskId }, data: { status: "pending", error: null, completedAt: null } });
    }
  }
}

/** Recomputes a workflow's aggregate status and progress from its children. */
export async function refreshWorkflow(parentId: string): Promise<void> {
  const parent = await db.task.findUnique({ where: { id: parentId } });
  if (!parent || parent.kind !== "orchestrator.workflow") return;
  const children = await db.task.findMany({ where: { parentId }, select: { status: true, progress: true, kind: true } });
  if (children.length === 0) return;
  const progress = Math.round(children.reduce((s, c) => s + (isFinished(c.status) ? 100 : c.progress), 0) / children.length);
  const active = children.some((c) => !isFinished(c.status));
  const report = children.find((c) => c.kind === "orchestrator.report");
  let status: string;
  if (active) status = children.some((c) => c.status === "running") ? "running" : children.some((c) => c.status === "waiting_approval") && !children.some((c) => c.status === "queued" || c.status === "pending") ? "waiting_approval" : "queued";
  else if (children.every((c) => c.status === "cancelled")) status = "cancelled";
  else if (report?.status === "completed") status = "completed";
  else status = children.some((c) => c.status === "failed") ? "failed" : "cancelled";
  await db.task.update({
    where: { id: parentId },
    data: {
      status,
      progress,
      startedAt: parent.startedAt ?? (status !== "queued" ? new Date() : null),
      completedAt: isFinished(status) ? (parent.completedAt ?? new Date()) : null,
    },
  });
}

/**
 * Crash recovery, run when the worker starts: tasks left "running" by a
 * previous process are re-queued (if attempts remain) or failed.
 */
export async function recoverInterruptedTasks(): Promise<{ requeued: number; failed: number }> {
  const orphans = await db.task.findMany({ where: { status: "running" } });
  let requeued = 0;
  let failed = 0;
  for (const t of orphans) {
    if (t.attempts < t.maxAttempts) {
      await db.task.update({ where: { id: t.id }, data: { status: "queued", lockedBy: null, cancelRequested: false, currentStep: "Восстановлена после перезапуска" } });
      await taskLog(t.id, "warn", "Worker был остановлен во время выполнения — задача возвращена в очередь");
      requeued++;
    } else {
      await db.task.update({ where: { id: t.id }, data: { status: "failed", lockedBy: null, error: "Прервана перезапуском, попытки исчерпаны", completedAt: new Date() } });
      await taskLog(t.id, "error", "Прервана перезапуском worker, попытки исчерпаны");
      failed++;
    }
    if (t.parentId) await refreshWorkflow(t.parentId);
  }
  // Cancellation requests for tasks that are no longer running are resolved.
  const stale = await db.task.findMany({ where: { cancelRequested: true, status: { in: ["queued", "pending"] } } });
  for (const t of stale) await markCancelled(t.id);
  return { requeued, failed };
}
