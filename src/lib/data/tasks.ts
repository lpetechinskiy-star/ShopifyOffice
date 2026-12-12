import "server-only";
import { connection } from "next/server";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { getAgentDefinition } from "@/lib/agents/registry";
import { TASK_STATUSES, type TaskStatus } from "@/lib/domain/task";
import { toTaskSummary } from "@/lib/data/mappers";

export const TASK_KIND_LABEL: Record<string, string> = {
  "orchestrator.workflow": "Миссия",
  "orchestrator.report": "Итоговый отчёт",
  "product-images.find": "Картинки товаров",
  "product-hunter.research": "Поиск товаров",
  "market-analyst.analyze": "Анализ рынка",
  "supplier-manager.find": "Поставщики",
  "ad-strategist.concepts": "Реклама",
  "profit-analyst.calculate": "Юнит-экономика",
  "store-manager.plan": "Магазин",
  "approval.execute": "Подтверждение",
};

export function agentName(id: string | null): string {
  return id ? (getAgentDefinition(id)?.name ?? id) : "Координатор";
}

export interface TaskFilters {
  status?: string;
  agent?: string;
  q?: string;
  view?: string;
}

export async function listTasks(f: TaskFilters) {
  await connection();
  const where: Prisma.TaskWhereInput = {};
  if (f.status && (TASK_STATUSES as readonly string[]).includes(f.status)) where.status = f.status;
  if (f.agent) where.agentId = f.agent === "orchestrator" ? null : f.agent;
  if (f.q) where.OR = [{ title: { contains: f.q } }, { description: { contains: f.q } }];
  if (f.view === "missions") where.kind = "orchestrator.workflow";
  else if (f.view !== "all") where.parentId = null;
  const [rows, counts] = await Promise.all([
    db.task.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, include: { _count: { select: { children: true } } } }),
    db.task.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return {
    tasks: rows.map((t) => ({ ...toTaskSummary(t), kind: t.kind, agentName: agentName(t.agentId), children: t._count.children, attempts: t.attempts, maxAttempts: t.maxAttempts })),
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Partial<Record<TaskStatus, number>>,
  };
}

function parseJson(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

export async function getTaskDetail(id: string) {
  await connection();
  const t = await db.task.findUnique({
    where: { id },
    include: {
      parent: { select: { id: true, title: true } },
      dependsOn: { include: { dependsOn: { select: { id: true, title: true, status: true } } } },
      dependents: { include: { task: { select: { id: true, title: true, status: true } } } },
      children: {
        orderBy: { createdAt: "asc" },
        include: { dependsOn: { select: { dependsOnId: true } } },
      },
      approvals: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!t) return null;
  const scope = t.kind === "orchestrator.workflow" ? [t.id, ...t.children.map((c) => c.id)] : [t.id];
  const [logs, sources, facts, reports, products] = await Promise.all([
    db.taskLog.findMany({ where: { taskId: { in: scope } }, orderBy: { createdAt: "desc" }, take: 300 }),
    db.source.findMany({ where: { taskId: { in: scope } }, orderBy: { retrievedAt: "desc" }, take: 100 }),
    db.fact.findMany({ where: { taskId: { in: scope } }, orderBy: { createdAt: "desc" }, take: 100, include: { source: { select: { url: true } } } }),
    db.report.findMany({ where: { taskId: { in: scope } }, orderBy: { createdAt: "desc" } }),
    db.product.findMany({ where: { taskId: { in: scope } }, orderBy: { score: "desc" } }),
  ]);
  const titles = new Map(t.children.map((c) => [c.id, c.title]));
  titles.set(t.id, t.title);
  return {
    task: { ...toTaskSummary(t), kind: t.kind, description: t.description, input: parseJson(t.input), result: parseJson(t.result), attempts: t.attempts, maxAttempts: t.maxAttempts, cancelRequested: t.cancelRequested, nextRunAt: t.nextRunAt?.toISOString() ?? null, agentName: agentName(t.agentId), updatedAt: t.updatedAt.toISOString() },
    parent: t.parent,
    dependsOn: t.dependsOn.map((d) => d.dependsOn),
    dependents: t.dependents.map((d) => d.task),
    children: t.children.map((c) => ({ ...toTaskSummary(c), kind: c.kind, agentName: agentName(c.agentId), dependsOn: c.dependsOn.map((d) => d.dependsOnId), attempts: c.attempts })),
    approvals: t.approvals,
    logs: logs.map((l) => ({ id: l.id, taskId: l.taskId, taskTitle: titles.get(l.taskId) ?? "", level: l.level, message: l.message, data: l.data, at: l.createdAt.toISOString() })),
    sources,
    facts,
    reports: reports.map((r) => ({ ...r, data: parseJson(r.data) })),
    products,
  };
}
