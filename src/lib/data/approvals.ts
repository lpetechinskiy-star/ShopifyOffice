import "server-only";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { agentName } from "@/lib/data/tasks";

function parse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

export async function getApprovals() {
  await connection();
  const [pending, history] = await Promise.all([
    db.approval.findMany({ where: { status: "pending" }, orderBy: { createdAt: "asc" }, include: { task: { select: { id: true, parentId: true } } } }),
    db.approval.findMany({ where: { status: { not: "pending" } }, orderBy: { updatedAt: "desc" }, take: 50 }),
  ]);
  const map = (a: (typeof history)[number]) => ({
    id: a.id,
    agentName: agentName(a.agentId),
    actionType: a.actionType,
    title: a.title,
    reason: a.reason,
    payload: parse(a.payload),
    payloadHash: a.payloadHash,
    consequences: a.consequences,
    status: a.status,
    outcome: a.outcome,
    createdAt: a.createdAt.toISOString(),
    decidedAt: a.decidedAt?.toISOString() ?? null,
    taskId: a.taskId,
  });
  return {
    pending: pending.map((a) => ({ ...map(a), workflowId: a.task?.parentId ?? null })),
    history: history.map(map),
  };
}
export type ApprovalView = Awaited<ReturnType<typeof getApprovals>>["pending"][number];
