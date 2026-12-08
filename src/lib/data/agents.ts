import "server-only";
import { connection } from "next/server";
import { db, ensureDbReady } from "@/lib/db";
import { AGENTS, AGENT_IDS, type AgentId } from "@/lib/agents/registry";
import { deriveAgentActivity } from "@/lib/domain/agent-status";
import { FINISHED_TASK_STATUSES } from "@/lib/domain/task";
import { toTaskSummary } from "@/lib/data/mappers";
import type { AgentDetail, AgentOverview, AgentStats } from "@/lib/data/types";

const globalForSeed = globalThis as unknown as { __agentsSeeded?: Promise<void> };

/** Creates the six agent rows on first use. Idempotent and race-safe. */
export function ensureAgentsSeeded(): Promise<void> {
  globalForSeed.__agentsSeeded ??= (async () => {
    await ensureDbReady();
    const existing = await db.agent.findMany({ select: { id: true } });
    const have = new Set(existing.map((a) => a.id));
    const missing = AGENT_IDS.filter((id) => !have.has(id));
    for (const id of missing) {
      await db.agent.upsert({ where: { id }, create: { id }, update: {} });
    }
  })().catch((err: unknown) => {
    globalForSeed.__agentsSeeded = undefined;
    throw err;
  });
  return globalForSeed.__agentsSeeded;
}

/** Live status of all six agents, derived from real tasks and approvals. */
export async function getAgentsOverview(): Promise<AgentOverview[]> {
  await connection();
  await ensureAgentsSeeded();

  const [rows, statusCounts, approvalCounts, workingTasks] = await Promise.all([
    db.agent.findMany(),
    db.task.groupBy({
      by: ["agentId", "status"],
      where: { agentId: { not: null }, status: { in: ["queued", "working", "waiting_approval"] } },
      _count: { _all: true },
    }),
    db.approval.groupBy({
      by: ["agentId"],
      where: { status: "pending", agentId: { not: null } },
      _count: { _all: true },
    }),
    db.task.findMany({ where: { status: "working", agentId: { not: null } }, orderBy: { startedAt: "desc" } }),
  ]);

  const lastFinished = await Promise.all(
    AGENT_IDS.map((id) =>
      db.task.findFirst({
        where: { agentId: id, status: { in: [...FINISHED_TASK_STATUSES] } },
        orderBy: { updatedAt: "desc" },
        select: { status: true },
      }),
    ),
  );

  const count = (agentId: string, status: string) =>
    statusCounts.find((c) => c.agentId === agentId && c.status === status)?._count._all ?? 0;

  return AGENTS.map((def, i) => {
    const row = rows.find((r) => r.id === def.id);
    const enabled = row?.enabled ?? true;
    const pendingApprovals = approvalCounts.find((a) => a.agentId === def.id)?._count._all ?? 0;
    const active = workingTasks.find((t) => t.agentId === def.id) ?? null;
    const input = {
      enabled,
      workingTasks: count(def.id, "working"),
      queuedTasks: count(def.id, "queued"),
      waitingApprovalTasks: count(def.id, "waiting_approval"),
      pendingApprovals,
      lastFinishedStatus: lastFinished[i]?.status ?? null,
    };
    return {
      id: def.id,
      enabled,
      activity: deriveAgentActivity(input),
      activeTask: active ? toTaskSummary(active) : null,
      queuedCount: input.queuedTasks,
      pendingApprovals,
    };
  });
}

function computeStats(
  counts: { status: string; _count: { _all: number } }[],
  durations: { startedAt: Date | null; completedAt: Date | null }[],
): AgentStats {
  const by = (s: string) => counts.find((c) => c.status === s)?._count._all ?? 0;
  const total = counts.reduce((sum, c) => sum + c._count._all, 0);
  const completed = by("completed");
  const failed = by("failed");
  const ms = durations
    .filter((d) => d.startedAt && d.completedAt)
    .map((d) => d.completedAt!.getTime() - d.startedAt!.getTime())
    .filter((v) => v >= 0);
  return {
    total,
    completed,
    failed,
    cancelled: by("cancelled"),
    successRate: completed + failed > 0 ? completed / (completed + failed) : null,
    avgDurationMs: ms.length > 0 ? Math.round(ms.reduce((a, b) => a + b, 0) / ms.length) : null,
  };
}

export async function getAgentDetail(id: AgentId): Promise<AgentDetail> {
  const overviewAll = await getAgentsOverview();
  const overview = overviewAll.find((o) => o.id === id);
  if (!overview) throw new Error(`Agent ${id} not found`);

  const [settings, queue, history, results, sources, failedTasks, errorLogs, statusCounts, durations] =
    await Promise.all([
      db.agent.findUniqueOrThrow({ where: { id } }),
      db.task.findMany({
        where: { agentId: id, status: "queued" },
        orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
        take: 20,
      }),
      db.task.findMany({
        where: { agentId: id, status: { in: [...FINISHED_TASK_STATUSES] } },
        orderBy: { updatedAt: "desc" },
        take: 20,
      }),
      db.task.findMany({
        where: { agentId: id, status: "completed", result: { not: null } },
        orderBy: { completedAt: "desc" },
        take: 5,
      }),
      db.source.findMany({ where: { task: { agentId: id } }, orderBy: { retrievedAt: "desc" }, take: 20 }),
      db.task.findMany({
        where: { agentId: id, status: "failed" },
        orderBy: { updatedAt: "desc" },
        take: 10,
      }),
      db.taskLog.findMany({
        where: { level: "error", task: { agentId: id } },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { task: { select: { title: true } } },
      }),
      db.task.groupBy({ by: ["status"], where: { agentId: id }, _count: { _all: true } }),
      db.task.findMany({
        where: { agentId: id, status: "completed" },
        orderBy: { completedAt: "desc" },
        take: 200,
        select: { startedAt: true, completedAt: true },
      }),
    ]);

  const errors = [
    ...failedTasks.map((t) => ({
      id: `task-${t.id}`,
      message: t.error ?? "Задача завершилась с ошибкой без описания",
      at: t.updatedAt.toISOString(),
      taskId: t.id,
      taskTitle: t.title,
    })),
    ...errorLogs.map((l) => ({
      id: `log-${l.id}`,
      message: l.message,
      at: l.createdAt.toISOString(),
      taskId: l.taskId,
      taskTitle: l.task.title,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 10);

  return {
    overview,
    settings: {
      enabled: settings.enabled,
      temperature: settings.temperature,
      maxRetries: settings.maxRetries,
      notes: settings.notes,
      updatedAt: settings.updatedAt.toISOString(),
    },
    queue: queue.map(toTaskSummary),
    history: history.map(toTaskSummary),
    results: results.map((t) => ({
      ...toTaskSummary(t),
      resultPreview: t.result ? t.result.slice(0, 400) : null,
    })),
    sources: sources.map((s) => ({
      id: s.id,
      url: s.url,
      title: s.title,
      method: s.method,
      reliability: s.reliability,
      retrievedAt: s.retrievedAt.toISOString(),
    })),
    errors,
    stats: computeStats(statusCounts, durations),
  };
}
