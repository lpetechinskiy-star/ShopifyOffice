import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { canonicalJson, type ActionType } from "@/lib/domain/approval";
import type { AgentId } from "@/lib/agents/registry";
import { executeApprovedAction } from "@/server/approvals/executors";
import { refreshWorkflow } from "@/server/queue/queue";
import { taskLog } from "@/server/logging";

export function payloadHash(payload: unknown): string {
  return createHash("sha256").update(canonicalJson(payload)).digest("hex");
}

/**
 * Prepares an external action. Nothing is executed here: an
 * "approval.execute" task in status waiting_approval is created and only a
 * decision in the Approval Center can move it on.
 */
export async function requestApproval(args: {
  agentId: AgentId;
  sourceTaskId: string;
  parentId: string | null;
  actionType: ActionType;
  title: string;
  reason: string;
  payload: Record<string, unknown>;
  consequences: string;
}) {
  const hash = payloadHash(args.payload);
  return db.$transaction(async (tx) => {
    const task = await tx.task.create({
      data: {
        title: args.title,
        description: args.reason,
        kind: "approval.execute",
        agentId: args.agentId,
        parentId: args.parentId,
        status: "waiting_approval",
        input: JSON.stringify({ sourceTaskId: args.sourceTaskId }),
        maxAttempts: 1,
      },
    });
    const approval = await tx.approval.create({
      data: {
        agentId: args.agentId,
        taskId: task.id,
        actionType: args.actionType,
        title: args.title,
        reason: args.reason,
        payload: JSON.stringify(args.payload),
        payloadHash: hash,
        consequences: args.consequences,
      },
    });
    return { approval, task };
  });
}

export class ApprovalError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message);
  }
}

/**
 * Applies a user decision. The client must send the payload hash it showed
 * the user; if the stored payload no longer matches, the approval is invalid.
 */
export async function decideApproval(id: string, decision: "approve" | "reject", clientHash: string) {
  const approval = await db.approval.findUnique({ where: { id } });
  if (!approval) throw new ApprovalError("Запрос на подтверждение не найден", 404, "NOT_FOUND");
  if (approval.status !== "pending") {
    throw new ApprovalError(`Решение уже принято (статус: ${approval.status})`, 409, "ALREADY_DECIDED");
  }
  let payload: unknown;
  try {
    payload = JSON.parse(approval.payload);
  } catch {
    payload = null;
  }
  const actual = payloadHash(payload);
  if (actual !== approval.payloadHash || clientHash !== approval.payloadHash) {
    await db.approval.update({
      where: { id },
      data: { status: "invalidated", outcome: "Содержимое действия изменилось после подготовки — подтверждение недействительно.", decidedAt: new Date() },
    });
    if (approval.taskId) {
      await db.task.update({ where: { id: approval.taskId }, data: { status: "cancelled", error: "Payload изменён — подтверждение недействительно", completedAt: new Date() } });
    }
    throw new ApprovalError("Содержимое действия изменилось. Подтверждение недействительно — запросите действие заново.", 409, "PAYLOAD_CHANGED");
  }

  // Claim the decision atomically so a double click cannot execute twice.
  const claimed = await db.approval.updateMany({
    where: { id, status: "pending" },
    data: { status: decision === "approve" ? "approved" : "rejected", decidedAt: new Date() },
  });
  if (claimed.count !== 1) throw new ApprovalError("Решение уже принято", 409, "ALREADY_DECIDED");

  if (decision === "reject") {
    if (approval.taskId) {
      await db.task.update({ where: { id: approval.taskId }, data: { status: "cancelled", error: "Отклонено пользователем", completedAt: new Date() } });
      await taskLog(approval.taskId, "info", "Действие отклонено пользователем");
      await refreshParentOf(approval.taskId);
    }
    return db.approval.update({ where: { id }, data: { outcome: "Отклонено пользователем. Действие не выполнялось." } });
  }

  const outcome = await executeApprovedAction(approval.actionType as ActionType);
  const updated = await db.approval.update({
    where: { id },
    data: {
      status: outcome.status,
      outcome: outcome.message,
      executedAt: outcome.status === "executed" ? new Date() : null,
    },
  });
  if (approval.taskId) {
    await db.task.update({
      where: { id: approval.taskId },
      data: {
        status: outcome.status === "failed" ? "failed" : "completed",
        progress: 100,
        result: JSON.stringify({ executed: outcome.status === "executed", outcome: outcome.message }),
        error: outcome.status === "failed" ? outcome.message : null,
        completedAt: new Date(),
      },
    });
    await taskLog(approval.taskId, "info", `Подтверждено пользователем. ${outcome.message}`);
    await refreshParentOf(approval.taskId);
  }
  return updated;
}

async function refreshParentOf(taskId: string) {
  const t = await db.task.findUnique({ where: { id: taskId }, select: { parentId: true } });
  if (t?.parentId) await refreshWorkflow(t.parentId);
}
