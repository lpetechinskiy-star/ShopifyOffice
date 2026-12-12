import "server-only";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { getAgentDefinition } from "@/lib/agents/registry";
import { getAgentsOverview } from "@/lib/data/agents";
import { toTaskSummary } from "@/lib/data/mappers";
import type { OfficeSnapshot, WallScreenData } from "@/lib/data/types";
import type { SystemHealth } from "@/lib/domain/health";
import { getSystemHealth, workerLimitUntil } from "@/lib/system/health";
import { splitError } from "@/lib/error-text";

const DAY_MS = 24 * 60 * 60 * 1000;
const TREND_BUCKETS = 12;

/** Count timestamps into equal buckets between `since` and now, oldest first. */
function bucket(dates: (Date | null)[], since: Date): number[] {
  const out = new Array<number>(TREND_BUCKETS).fill(0);
  const span = DAY_MS / TREND_BUCKETS;
  for (const d of dates) {
    if (!d) continue;
    const i = Math.floor((d.getTime() - since.getTime()) / span);
    if (i >= 0 && i < TREND_BUCKETS) out[i] += 1;
  }
  return out;
}

function agentName(agentId: string | null): string | null {
  return agentId ? (getAgentDefinition(agentId)?.name ?? agentId) : null;
}

function healthWarnings(health: SystemHealth): WallScreenData["warnings"] {
  return health.components
    .filter((c) => c.state !== "ok")
    .map((c) => ({
      id: `health-${c.id}`,
      message: `${c.label}: ${c.summary}`,
    }));
}

/**
 * Everything the AI Office and its wall screen display. Every number comes
 * from SQLite or a live health check — nothing is generated.
 */
export async function getOfficeSnapshot(): Promise<OfficeSnapshot> {
  await connection();
  const health = await getSystemHealth();
  const database = health.components.find((c) => c.id === "database");
  if (database?.state !== "ok") {
    throw new AppError(
      "DB_UNAVAILABLE",
      `База данных: ${database?.summary ?? "недоступна"}`,
      503,
      database?.hint,
    );
  }
  const since = new Date(Date.now() - DAY_MS);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const notWorkflow = { kind: { not: "orchestrator.workflow" } };

  const [
    agents,
    working,
    queuedCount,
    completed,
    productTotal,
    latestProducts,
    pendingApprovals,
    failed24,
    failedTasks,
    events,
  ] = await Promise.all([
    getAgentsOverview(),
    db.task.findMany({
      where: { status: "running" },
      orderBy: { startedAt: "asc" },
      take: 6,
    }),
    db.task.count({ where: { status: "queued" } }),
    db.task.findMany({
      where: { status: "completed" },
      orderBy: { completedAt: "desc" },
      take: 4,
    }),
    db.product.count(),
    db.product.findMany({ orderBy: { researchedAt: "desc" }, take: 3 }),
    db.approval.count({ where: { status: "pending" } }),
    db.task.count({ where: { status: "failed", updatedAt: { gte: since } } }),
    db.task.findMany({
      where: { status: "failed", updatedAt: { gte: since } },
      orderBy: { updatedAt: "desc" },
      take: 3,
    }),
    db.systemEvent.findMany({
      where: { level: { in: ["warn", "error"] }, createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);
  const [startedRows, createdRows, approvalRows, failedRows] =
    await Promise.all([
      db.task.findMany({
        where: { ...notWorkflow, startedAt: { gte: since } },
        select: { startedAt: true },
      }),
      db.task.findMany({
        where: { ...notWorkflow, createdAt: { gte: since } },
        select: { createdAt: true },
      }),
      db.approval.findMany({
        where: { createdAt: { gte: since } },
        select: { createdAt: true },
      }),
      db.task.findMany({
        where: { status: "failed", updatedAt: { gte: since } },
        select: { updatedAt: true },
      }),
    ]);
  const [
    tasksToday,
    completedToday,
    completedTotal,
    failedToday,
    workflowRows,
  ] = await Promise.all([
    db.task.count({ where: { ...notWorkflow, createdAt: { gte: today } } }),
    db.task.count({
      where: {
        ...notWorkflow,
        status: "completed",
        completedAt: { gte: today },
      },
    }),
    db.task.count({ where: { ...notWorkflow, status: "completed" } }),
    db.task.count({
      where: { ...notWorkflow, status: "failed", completedAt: { gte: today } },
    }),
    db.task.findMany({
      where: { kind: "orchestrator.workflow" },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { children: { select: { status: true } } },
    }),
  ]);

  const limitUntil = await workerLimitUntil();
  const errors = [
    ...failedTasks.map((t) => ({
      id: `task-${t.id}`,
      message: `${t.title}: ${t.error ? splitError(t.error).summary : "ошибка без описания"}`,
      at: t.updatedAt.toISOString(),
      source: agentName(t.agentId) ?? "Координатор",
    })),
    ...events
      .filter((e) => e.level === "error")
      .map((e) => ({
        id: `event-${e.id}`,
        message: e.message,
        at: e.createdAt.toISOString(),
        source: e.scope,
      })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 4);

  const warnings = [
    ...healthWarnings(health),
    ...events
      .filter((e) => e.level === "warn")
      .map((e) => ({ id: `event-${e.id}`, message: e.message })),
  ].slice(0, 5);

  return {
    generatedAt: new Date().toISOString(),
    demo: false,
    agents,
    health,
    kpis: {
      activeAgents: agents.filter((a) => a.activity === "working").length,
      enabledAgents: agents.filter((a) => a.enabled).length,
      tasksToday,
      completedToday,
      completedTotal,
      failedToday,
      healthyComponents: health.components.filter((c) => c.state === "ok")
        .length,
      totalComponents: health.components.length,
    },
    workflows: workflowRows.map((w) => ({
      id: w.id,
      title: w.title,
      status: toTaskSummary(w).status,
      progress: w.progress,
      steps: w.children.length,
      doneSteps: w.children.filter((c) => c.status === "completed").length,
      createdAt: w.createdAt.toISOString(),
    })),
    screen: {
      workingTasks: working.map((t) => ({
        ...toTaskSummary(t),
        agentName: agentName(t.agentId),
      })),
      queuedCount,
      activeAgents: agents.filter((a) => a.activity === "working").length,
      recentCompleted: completed.map((t) => ({
        ...toTaskSummary(t),
        agentName: agentName(t.agentId),
      })),
      products: {
        total: productTotal,
        latest: latestProducts.map((p) => ({
          id: p.id,
          name: p.name,
          status: p.status,
          researchedAt: p.researchedAt.toISOString(),
        })),
      },
      pendingApprovals,
      failedLast24h: failed24,
      trends: {
        working: bucket(
          startedRows.map((r) => r.startedAt),
          since,
        ),
        queued: bucket(
          createdRows.map((r) => r.createdAt),
          since,
        ),
        approvals: bucket(
          approvalRows.map((r) => r.createdAt),
          since,
        ),
        failed: bucket(
          failedRows.map((r) => r.updatedAt),
          since,
        ),
      },
      errors,
      warnings,
      llmLimitUntil: limitUntil ? new Date(limitUntil).toISOString() : null,
    },
  };
}
