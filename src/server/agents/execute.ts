import { db } from "@/lib/db";
import type { Task } from "@/generated/prisma/client";
import { buildSystemPrompt } from "@/lib/agents/prompts";
import { isAgentId } from "@/lib/agents/registry";
import { getRunner } from "@/server/agents";
import type { AgentContext, DependencyResult } from "@/server/agents/types";
import { getLlm, resolveLlm } from "@/server/ai/provider";
import {
  CancelledError,
  TaskError,
  errorMessage,
  isAbortError,
} from "@/server/errors";
import { taskLog } from "@/server/logging";
import {
  completeTask,
  failTask,
  markCancelled,
  refreshWorkflow,
  requeueTask,
} from "@/server/queue/queue";

/** Hard upper bound for one task, so a stuck page or model cannot block an agent forever. */
export const TASK_TIMEOUT_MS = 20 * 60_000;

export type ExecutionOutcome =
  | "completed"
  | "failed"
  | "retry"
  | "cancelled"
  | "requeued";

export interface ExecuteOptions {
  /** Aborted by the worker for user cancellation or shutdown */
  controller: AbortController;
  /** Set by the worker before aborting, to tell why */
  abortReason: () => "cancel" | "shutdown" | null;
}

function parseInput(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

/**
 * Runs one claimed task to a final state. Never throws: every outcome is
 * persisted on the task.
 */
export async function executeTask(
  task: Task,
  opts: ExecuteOptions,
): Promise<ExecutionOutcome> {
  const runner = getRunner(task.kind);
  if (!runner) {
    await failTask(task.id, `Неизвестный тип задачи: ${task.kind}`, false);
    return "failed";
  }
  const timeout = AbortSignal.timeout(TASK_TIMEOUT_MS);
  const signal = AbortSignal.any([opts.controller.signal, timeout]);

  try {
    const parsed = runner.inputSchema.safeParse(parseInput(task.input));
    if (!parsed.success) {
      throw new TaskError(
        `Некорректные параметры задачи: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`,
        {
          retryable: false,
          code: "BAD_INPUT",
        },
      );
    }

    const agent = task.agentId
      ? await db.agent.findUnique({ where: { id: task.agentId } })
      : null;
    if (agent && !agent.enabled)
      throw new TaskError("Агент отключён", {
        retryable: false,
        code: "AGENT_DISABLED",
        hint: "Включите агента на его странице.",
      });

    if (runner.needsLlm) {
      // explicit, user-friendly errors before any work
      const llm = await resolveLlm();
      await taskLog(
        task.id,
        "info",
        `Модель: ${llm.id === "gemini" ? "Gemini" : "Ollama"} · ${llm.model}${llm.fallback ? " (запасная: ключ Gemini не задан)" : ""}`,
      );
    }

    const depsRows = await db.taskDependency.findMany({
      where: { taskId: task.id },
      include: { dependsOn: true },
    });
    const deps: DependencyResult[] = depsRows.map((d) => ({
      taskId: d.dependsOn.id,
      kind: d.dependsOn.kind,
      agentId: d.dependsOn.agentId,
      result: d.dependsOn.result ? parseInput(d.dependsOn.result) : null,
    }));

    let lastProgressWrite = 0;
    const ctx: AgentContext = {
      taskId: task.id,
      title: task.title,
      parentId: task.parentId,
      agentId: task.agentId && isAgentId(task.agentId) ? task.agentId : null,
      signal,
      llm: getLlm(),
      systemPrompt:
        task.agentId && isAgentId(task.agentId)
          ? buildSystemPrompt(task.agentId, agent?.notes ?? "")
          : "",
      temperature: agent?.temperature ?? null,
      deps,
      log: (message, data, level = "info") =>
        taskLog(task.id, level, message, data),
      async progress(percent, step) {
        const now = Date.now();
        await db.task.update({
          where: { id: task.id },
          data: {
            progress: Math.max(0, Math.min(99, Math.round(percent))),
            currentStep: step,
            heartbeatAt: new Date(),
          },
        });
        await taskLog(task.id, "info", step);
        if (task.parentId && now - lastProgressWrite > 2000) {
          lastProgressWrite = now;
          await refreshWorkflow(task.parentId);
        }
      },
      checkpoint() {
        if (signal.aborted) throw new CancelledError();
      },
    };

    await taskLog(
      task.id,
      "info",
      `Старт: ${runner.label} (попытка ${task.attempts}/${task.maxAttempts})`,
    );
    const result = await runner.run(ctx, parsed.data as never);
    if (signal.aborted) throw new CancelledError();
    await completeTask(task.id, result);
    return "completed";
  } catch (err) {
    const reason = opts.abortReason();
    if (reason === "shutdown") {
      await requeueTask(
        task.id,
        "Worker остановлен — задача вернётся в очередь при следующем запуске",
      );
      return "requeued";
    }
    if (reason === "cancel" || err instanceof CancelledError) {
      await markCancelled(task.id, "Остановлена пользователем");
      return "cancelled";
    }
    if (timeout.aborted) {
      return failTask(
        task.id,
        `Превышено время выполнения (${TASK_TIMEOUT_MS / 60_000} мин)`,
        true,
      );
    }
    if (err instanceof TaskError)
      return failTask(task.id, err.message, err.retryable, err.hint, err.detail);
    if (isAbortError(err))
      return failTask(task.id, "Операция прервана по таймауту", true);
    // Unexpected programming/data error: do not retry blindly.
    await taskLog(task.id, "error", "Непредвиденная ошибка", {
      stack: err instanceof Error ? err.stack : undefined,
    });
    return failTask(task.id, errorMessage(err), false);
  }
}
