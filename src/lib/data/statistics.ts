import "server-only";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { AGENTS } from "@/lib/agents/registry";
import { PRODUCT_STATUSES, PRODUCT_STATUS_LABEL, SOURCE_STATUS_LABEL } from "@/lib/domain/product";

export const STAT_DAYS = 14;

export interface DayBucket {
  day: string;
  label: string;
  completed: number;
  failed: number;
  cancelled: number;
}

export interface AgentStat {
  id: string;
  name: string;
  role: string;
  accent: string;
  total: number;
  completed: number;
  failed: number;
  cancelled: number;
  active: number;
  successRate: number | null;
  avgDurationMs: number | null;
  lastActivity: string | null;
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** All figures are computed from SQLite on every request; nothing is sampled or invented. */
export async function getStatistics() {
  await connection();
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (STAT_DAYS - 1));

  const [tasks, products, sourcesByStatus, sourcesByMethod, approvals, suppliers, concepts, reports, workflows] = await Promise.all([
    db.task.findMany({
      where: { kind: { not: "orchestrator.workflow" } },
      select: { agentId: true, status: true, startedAt: true, completedAt: true, updatedAt: true, createdAt: true },
    }),
    db.product.groupBy({ by: ["status"], _count: { _all: true } }),
    db.source.groupBy({ by: ["status"], _count: { _all: true } }),
    db.source.groupBy({ by: ["method"], _count: { _all: true } }),
    db.approval.groupBy({ by: ["status"], _count: { _all: true } }),
    db.supplier.count(),
    db.adConcept.count(),
    db.report.count(),
    db.task.groupBy({ by: ["status"], where: { kind: "orchestrator.workflow" }, _count: { _all: true } }),
  ]);

  const days: DayBucket[] = [];
  const byDay = new Map<string, DayBucket>();
  for (let i = 0; i < STAT_DAYS; i++) {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    const b: DayBucket = { day: dayKey(d), label: d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }), completed: 0, failed: 0, cancelled: 0 };
    days.push(b);
    byDay.set(b.day, b);
  }

  const agentMap = new Map<string, AgentStat>(
    AGENTS.map((a) => [
      a.id,
      { id: a.id, name: a.name, role: a.role, accent: a.appearance.accent, total: 0, completed: 0, failed: 0, cancelled: 0, active: 0, successRate: null, avgDurationMs: null, lastActivity: null },
    ]),
  );
  const durations = new Map<string, number[]>();
  const allDurations: number[] = [];
  let active = 0;

  for (const t of tasks) {
    const terminal = t.status === "completed" || t.status === "failed" || t.status === "cancelled";
    if (!terminal) active += t.status === "running" || t.status === "queued" || t.status === "waiting_approval" ? 1 : 0;
    if (terminal) {
      const at = t.completedAt ?? t.updatedAt;
      const b = byDay.get(dayKey(at));
      if (b) b[t.status as "completed" | "failed" | "cancelled"]++;
    }
    const a = t.agentId ? agentMap.get(t.agentId) : undefined;
    if (!a) continue;
    a.total++;
    if (t.status === "completed") a.completed++;
    else if (t.status === "failed") a.failed++;
    else if (t.status === "cancelled") a.cancelled++;
    else if (t.status === "running" || t.status === "queued" || t.status === "waiting_approval") a.active++;
    const last = (t.completedAt ?? t.startedAt ?? t.createdAt).toISOString();
    if (!a.lastActivity || last > a.lastActivity) a.lastActivity = last;
    if (t.status === "completed" && t.startedAt && t.completedAt) {
      const ms = t.completedAt.getTime() - t.startedAt.getTime();
      if (ms >= 0) {
        if (!durations.has(a.id)) durations.set(a.id, []);
        durations.get(a.id)!.push(ms);
        allDurations.push(ms);
      }
    }
  }
  for (const a of agentMap.values()) {
    const decided = a.completed + a.failed;
    a.successRate = decided ? a.completed / decided : null;
    const ds = durations.get(a.id);
    a.avgDurationMs = ds?.length ? Math.round(ds.reduce((s, x) => s + x, 0) / ds.length) : null;
  }

  const count = <T extends { _count: { _all: number } }>(rows: T[], key: (r: T) => string) => new Map(rows.map((r) => [key(r), r._count._all]));
  const productCounts = count(products, (r) => r.status);
  const completedAll = tasks.filter((t) => t.status === "completed").length;
  const failedAll = tasks.filter((t) => t.status === "failed").length;

  return {
    hasData: tasks.length > 0 || products.length > 0,
    totals: {
      tasks: tasks.length,
      completed: completedAll,
      failed: failedAll,
      active,
      successRate: completedAll + failedAll ? completedAll / (completedAll + failedAll) : null,
      avgDurationMs: allDurations.length ? Math.round(allDurations.reduce((s, x) => s + x, 0) / allDurations.length) : null,
      products: products.reduce((s, r) => s + r._count._all, 0),
      suppliers,
      concepts,
      reports,
      workflows: workflows.reduce((s, r) => s + r._count._all, 0),
    },
    days,
    agents: [...agentMap.values()],
    products: PRODUCT_STATUSES.map((s) => ({ key: s, label: PRODUCT_STATUS_LABEL[s], value: productCounts.get(s) ?? 0 })),
    sources: sourcesByStatus.map((r) => ({ key: r.status, label: SOURCE_STATUS_LABEL[r.status] ?? r.status, value: r._count._all })).sort((a, b) => b.value - a.value),
    sourceMethods: sourcesByMethod.map((r) => ({ key: r.method, value: r._count._all })).sort((a, b) => b.value - a.value),
    approvals: Object.fromEntries(approvals.map((r) => [r.status, r._count._all])) as Record<string, number>,
  };
}

export type Statistics = Awaited<ReturnType<typeof getStatistics>>;
