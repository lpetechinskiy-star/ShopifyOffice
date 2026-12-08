import "server-only";
import type { Task } from "@/generated/prisma/client";
import { parseTaskStatus } from "@/lib/domain/task";
import type { TaskSummary } from "@/lib/data/types";

export function toTaskSummary(t: Task): TaskSummary {
  return {
    id: t.id,
    title: t.title,
    status: parseTaskStatus(t.status),
    priority: t.priority,
    progress: Math.max(0, Math.min(100, t.progress)),
    currentStep: t.currentStep,
    agentId: t.agentId,
    error: t.error,
    createdAt: t.createdAt.toISOString(),
    startedAt: t.startedAt?.toISOString() ?? null,
    completedAt: t.completedAt?.toISOString() ?? null,
  };
}
