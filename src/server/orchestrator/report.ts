import { z } from "zod";
import { db } from "@/lib/db";
import { ORCHESTRATOR_PROMPT } from "@/lib/agents/prompts";
import type { TaskRunner } from "@/server/agents/types";
import { TaskError, errorMessage } from "@/server/errors";
import { workflowFailure } from "@/server/queue/queue";

/** Final step of every workflow: aggregates real results from SQLite. */
export const orchestratorReport: TaskRunner<
  Record<string, unknown>,
  unknown
> = {
  kind: "orchestrator.report",
  agentId: null,
  label: "Итоговый отчёт",
  needsLlm: false,
  inputSchema: z.record(z.string(), z.unknown()),
  async run(ctx) {
    if (!ctx.parentId) return { skipped: true };
    await ctx.progress(20, "Сбор результатов агентов");
    const workflow = await db.task.findUniqueOrThrow({
      where: { id: ctx.parentId },
    });
    const siblings = await db.task.findMany({
      where: { parentId: ctx.parentId, id: { not: ctx.taskId } },
      orderBy: { createdAt: "asc" },
    });
    const ids = siblings.map((s) => s.id);
    const [products, reports, suppliers, concepts, approvals, sources] =
      await Promise.all([
        db.product.findMany({
          where: {
            OR: [
              { taskId: { in: ids } },
              { reports: { some: { taskId: { in: ids } } } },
            ],
          },
          orderBy: { score: "desc" },
        }),
        db.report.findMany({ where: { taskId: { in: ids } } }),
        db.supplier.findMany({ where: { taskId: { in: ids } } }),
        db.adConcept.findMany({
          where: { taskId: { in: ids } },
          select: { id: true, title: true, productId: true },
        }),
        db.approval.findMany({
          where: { task: { parentId: ctx.parentId } },
          select: { id: true, title: true, status: true },
        }),
        db.source.groupBy({
          by: ["status"],
          where: { taskId: { in: ids } },
          _count: { _all: true },
        }),
      ]);
    const sourceCount = Object.fromEntries(
      sources.map((s) => [s.status, s._count._all]),
    );
    const steps = siblings.map((s) => ({
      id: s.id,
      title: s.title,
      kind: s.kind,
      status: s.status,
      error: s.error,
    }));
    const data = {
      goal: workflow.description,
      steps,
      products: products.map((p) => ({
        id: p.id,
        name: p.name,
        score: p.score,
        status: p.status,
        demand: p.demand,
        demandBasis: p.demandBasis,
        retailPrice: p.retailPrice,
      })),
      reports: reports.map((r) => ({
        id: r.id,
        kind: r.kind,
        title: r.title,
        summary: r.summary,
        productId: r.productId,
      })),
      suppliers: suppliers.map((s) => ({
        id: s.id,
        name: s.name,
        unitPrice: s.unitPrice,
        reliability: s.reliability,
        productId: s.productId,
      })),
      concepts,
      approvals,
      sources: {
        accessible: sourceCount.ok ?? 0,
        blocked:
          (sourceCount.blocked ?? 0) + (sourceCount.robots_disallowed ?? 0),
        failed: sourceCount.error ?? 0,
      },
      executiveSummary: null as string | null,
    };
    const failedSteps = steps.filter((s) => s.status !== "completed");
    const failure = failedSteps.length
      ? await workflowFailure(ctx.parentId)
      : null;
    const lines = [
      failure ? `${failure}.` : null,
      `Товаров: ${products.length}, отчётов: ${reports.length}, поставщиков: ${suppliers.length}, концепций: ${concepts.length}.`,
      `Источников доступно: ${data.sources.accessible}, заблокировано/запрещено: ${data.sources.blocked}, ошибок: ${data.sources.failed}.`,
      failedSteps.length
        ? `Не выполнено шагов: ${failedSteps.length}.`
        : "Все шаги выполнены.",
      approvals.some((a) => a.status === "pending")
        ? "Есть действия, ожидающие подтверждения."
        : null,
    ].filter(Boolean);

    await ctx.progress(60, "Сводка");
    try {
      data.executiveSummary = await ctx.llm.generateText({
        system: `${ORCHESTRATOR_PROMPT}\nСоставь краткую сводку (5–8 предложений, по-русски) ТОЛЬКО по переданным данным. Не добавляй цифр, которых нет в данных. Отметь, где данные — гипотезы.`,
        prompt: JSON.stringify({
          goal: data.goal,
          products: data.products,
          reports: data.reports.map((r) => ({
            title: r.title,
            summary: r.summary,
          })),
          suppliers: data.suppliers,
          sources: data.sources,
        }).slice(0, 12000),
        signal: ctx.signal,
      });
    } catch (err) {
      await ctx.log(
        `Сводка модели не сформирована: ${errorMessage(err)}`,
        undefined,
        "warn",
      );
    }
    const report = await db.report.create({
      data: {
        kind: "workflow",
        title: `Отчёт: ${workflow.title}`,
        summary: lines.join(" "),
        data: JSON.stringify(data),
        taskId: ctx.taskId,
      },
    });
    if (failure) {
      // the partial report is saved, but the step is not «Готово»
      throw new TaskError(`Отчёт неполный. ${failure}`, {
        retryable: false,
        code: "WORKFLOW_INCOMPLETE",
        hint: "Повторите упавший шаг — отчёт соберётся заново.",
      });
    }
    return { reportId: report.id, productIds: products.map((p) => p.id) };
  },
};
