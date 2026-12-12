import { z } from "zod";
import { db } from "@/lib/db";
import { ORCHESTRATOR_PROMPT } from "@/lib/agents/prompts";
import { getLlm } from "@/server/ai/provider";
import { errorMessage } from "@/server/errors";
import { buildPlan, guessIntent, INTENT_LABEL, IntentSchema, type Intent } from "@/server/orchestrator/plans";
import { DuplicateTaskError, dedupeKeyFor, enqueueTask } from "@/server/queue/queue";
import { taskLog } from "@/server/logging";

export const MissionInputSchema = z.object({
  goal: z.string().trim().min(5, "Опишите задачу подробнее (минимум 5 символов)").max(2000),
  intent: z.union([IntentSchema, z.literal("auto")]).default("auto"),
  urls: z.array(z.url("Некорректный URL")).max(10).default([]),
  productIds: z.array(z.string().min(1)).max(10).default([]),
  subject: z.string().trim().max(200).optional(),
  priority: z.number().int().min(0).max(3).default(1),
});
export type MissionInput = z.input<typeof MissionInputSchema>;

export const ClassificationSchema = z.object({
  intent: IntentSchema,
  query: z.string().min(2).max(120),
});

async function classify(goal: string): Promise<{ intent: Intent; query: string; method: "llm" | "keywords"; note?: string }> {
  try {
    const res = await getLlm().generateStructured({
      system: ORCHESTRATOR_PROMPT,
      prompt: `Задача пользователя:\n${goal}`,
      schema: ClassificationSchema,
      temperature: 0,
      signal: AbortSignal.timeout(60_000),
    });
    return { ...res.data, method: "llm" };
  } catch (err) {
    return {
      intent: guessIntent(goal),
      query: goal.slice(0, 120),
      method: "keywords",
      note: `Модель недоступна для планирования (${errorMessage(err)}) — тип определён по ключевым словам`,
    };
  }
}

/**
 * Turns a user goal into a workflow: a parent task plus a DAG of agent
 * sub-tasks. The DAG comes from static templates (plans.ts) so it is always
 * acyclic and bounded.
 */
export async function createWorkflowFromGoal(raw: MissionInput) {
  const input = MissionInputSchema.parse(raw);
  const dedupeKey = dedupeKeyFor(["workflow", input.goal.toLowerCase(), input.intent, input.urls, input.productIds, input.subject ?? null]);
  const existing = await db.task.findUnique({ where: { dedupeKey } });
  if (existing && !["completed", "failed", "cancelled"].includes(existing.status)) throw new DuplicateTaskError(existing.id);

  const cls = input.intent === "auto" ? await classify(input.goal) : { intent: input.intent, query: input.goal.slice(0, 120), method: "manual" as const };
  const needsTarget = cls.intent !== "product_research";
  const subject = input.subject ?? (needsTarget && input.productIds.length === 0 ? cls.query : undefined);
  const steps = buildPlan(cls.intent, { query: cls.query, urls: input.urls, productIds: input.productIds, subject, topN: 2 });

  const workflow = await enqueueTask({
    title: input.goal.length > 80 ? `${input.goal.slice(0, 77)}…` : input.goal,
    description: input.goal,
    kind: "orchestrator.workflow",
    agentId: null,
    input: { ...input, intent: cls.intent, query: cls.query, planning: cls.method },
    priority: input.priority,
    maxAttempts: 1,
    dedupeKey,
  });
  await taskLog(workflow.id, "info", `План: ${INTENT_LABEL[cls.intent]} (${cls.method === "llm" ? "определён моделью" : cls.method === "manual" ? "выбран пользователем" : "по ключевым словам"}), шагов: ${steps.length}`);
  if ("note" in cls && cls.note) await taskLog(workflow.id, "warn", cls.note);

  const ids = new Map<string, string>();
  for (const step of steps) {
    const t = await enqueueTask({
      title: step.title,
      kind: step.kind,
      agentId: step.agentId,
      input: step.input,
      parentId: workflow.id,
      priority: input.priority,
      maxAttempts: step.agentId ? undefined : 2,
      dependsOn: step.dependsOn.map((k) => {
        const id = ids.get(k);
        if (!id) throw new Error(`Ошибка плана: неизвестная зависимость ${k}`);
        return id;
      }),
    });
    ids.set(step.key, t.id);
  }
  await db.task.update({ where: { id: workflow.id }, data: { status: "queued" } });
  return { workflowId: workflow.id, intent: cls.intent, query: cls.query, planning: cls.method, steps: steps.length };
}
