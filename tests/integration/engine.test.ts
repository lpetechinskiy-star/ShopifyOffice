import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startFakeOllama, type FakeOllama } from "../support/fake-ollama";

/**
 * The real agent engine (orchestrator → queue → agents → final report)
 * against a fake Ollama that returns minimal schema-valid JSON. No network
 * besides the local fake: no URLs are given and SearXNG is not configured.
 */
let fake: FakeOllama;
let m: {
  db: typeof import("@/lib/db").db;
  queue: typeof import("@/server/queue/queue");
  executeTask: typeof import("@/server/agents/execute").executeTask;
  saveSettings: typeof import("@/server/settings").saveSettings;
  createWorkflowFromGoal: typeof import("@/server/orchestrator/planner").createWorkflowFromGoal;
  ensureAgentsSeeded: typeof import("@/lib/agents/seed").ensureAgentsSeeded;
};

beforeAll(async () => {
  fake = await startFakeOllama();
  // Must be set before any module reads the environment.
  process.env.OLLAMA_URL = fake.url;
  m = {
    db: (await import("@/lib/db")).db,
    queue: await import("@/server/queue/queue"),
    executeTask: (await import("@/server/agents/execute")).executeTask,
    saveSettings: (await import("@/server/settings")).saveSettings,
    createWorkflowFromGoal: (await import("@/server/orchestrator/planner")).createWorkflowFromGoal,
    ensureAgentsSeeded: (await import("@/lib/agents/seed")).ensureAgentsSeeded,
  };
});

beforeEach(async () => {
  const { db } = m;
  await m.ensureAgentsSeeded();
  await db.agent.updateMany({ data: { enabled: true } });
  for (const t of ["approval", "adConcept", "report", "fact", "supplier", "source", "product", "taskLog", "taskDependency", "task"] as const) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (db[t] as any).deleteMany();
  }
  await m.saveSettings("ai", { provider: "ollama", model: "qwen2.5:3b" });
  await m.saveSettings("search", { searxngUrl: null });
});

afterAll(async () => {
  await m?.db.$disconnect();
  await fake?.close();
});

/** Single-slot worker loop used by the tests. */
async function drain(limit = 40) {
  const outcomes: string[] = [];
  for (let i = 0; i < limit; i++) {
    await m.queue.promotePending();
    const task = await m.queue.claimNextTask("test-worker");
    if (!task) break;
    const controller = new AbortController();
    outcomes.push(`${task.kind}:${await m.executeTask(task, { controller, abortReason: () => null })}`);
  }
  return outcomes;
}

describe("agent engine", () => {
  it("runs a full product-research workflow as a DAG and writes a final report", async () => {
    const wf = await m.createWorkflowFromGoal({ goal: "Найди evergreen товары для дома для рынка США", intent: "product_research" });
    expect(wf.steps).toBeGreaterThanOrEqual(5);
    const outcomes = await drain();
    expect(outcomes.every((o) => o.endsWith(":completed"))).toBe(true);
    expect(outcomes.at(-1)).toBe("orchestrator.report:completed");

    const parent = await m.db.task.findUniqueOrThrow({ where: { id: wf.workflowId } });
    expect(parent.status).toBe("completed");
    expect(await m.db.report.count({ where: { kind: "workflow" } })).toBe(1);

    // Honesty: with no accessible sources there are no prices and scores stay capped.
    const products = await m.db.product.findMany();
    expect(products.length).toBeGreaterThan(0);
    for (const p of products) {
      expect(p.retailPrice).toBeNull();
      expect(p.score ?? 0).toBeLessThanOrEqual(60);
    }
    // No supplier was verified from a source, so nothing is proposed for sending.
    expect(await m.db.approval.count()).toBe(0);

    // Statistics and exports are computed from the same rows.
    const { getStatistics } = await import("@/lib/data/statistics");
    const stats = await getStatistics();
    expect(stats.totals.completed).toBe(outcomes.length);
    expect(stats.totals.failed).toBe(0);
    expect(stats.days.at(-1)?.completed).toBe(outcomes.length);
    const { exportRows, rowsToCsv } = await import("@/server/export");
    const rows = await exportRows("tasks");
    expect(rows).toHaveLength(outcomes.length + 1); // + the workflow itself
    expect(rowsToCsv(rows).split("\r\n")[0]).toContain("status");
    expect(await exportRows("products")).toHaveLength(products.length);
  });

  it("шаг упал → отчёт не «Готово», а называет упавший шаг и причину", async () => {
    const wf = await m.createWorkflowFromGoal({ goal: "Найди evergreen товары для дома для рынка США", intent: "product_research" });
    await m.saveSettings("ai", { model: "llama-not-installed" });
    const outcomes = await drain();
    expect(outcomes[0]).toBe("product-hunter.research:failed");
    const steps = await m.db.task.findMany({ where: { parentId: wf.workflowId } });
    const report = steps.find((s) => s.kind === "orchestrator.report")!;
    expect(report.status).not.toBe("completed");
    expect(report.status).toBe("cancelled");
    expect(report.error).toMatch(/^Не удалось: «Поиск товаров.*» завершился с ошибкой \(Выбранная модель/);
    expect(steps.filter((s) => s.kind !== "product-hunter.research" && s.kind !== "orchestrator.report").every((s) => s.status === "cancelled")).toBe(true);
    expect((await m.db.task.findUniqueOrThrow({ where: { id: wf.workflowId } })).status).toBe("failed");
  });

  it("a partial report is saved but the step ends «failed» and says what failed", async () => {
    const parent = await m.queue.enqueueTask({ title: "wf", kind: "orchestrator.workflow", description: "цель" });
    const ok = await m.queue.enqueueTask({ title: "Анализ рынка", kind: "market-analyst.analyze", agentId: "market-analyst", parentId: parent.id });
    const bad = await m.queue.enqueueTask({ title: "Поиск поставщиков", kind: "supplier-manager.find", agentId: "supplier-manager", parentId: parent.id });
    await m.db.task.update({ where: { id: ok.id }, data: { status: "completed" } });
    await m.db.task.update({ where: { id: bad.id }, data: { status: "failed", error: "Нет связи с Gemini\n\nПодробнее:\nfetch failed" } });
    await m.queue.enqueueTask({ title: "Итоговый отчёт", kind: "orchestrator.report", parentId: parent.id, dependsOn: [ok.id, bad.id] });
    const outcomes = await drain(3);
    expect(outcomes).toEqual(["orchestrator.report:failed"]);
    const report = await m.db.task.findFirstOrThrow({ where: { kind: "orchestrator.report" } });
    expect(report.error).toMatch(/^Отчёт неполный\. Не удалось: «Поиск поставщиков» завершился с ошибкой \(Нет связи с Gemini\)/);
    expect(await m.db.report.count({ where: { kind: "workflow" } })).toBe(1);
  });

  it("fails without retrying when the selected model is not installed", async () => {
    await m.saveSettings("ai", { model: "llama-not-installed" });
    const t = await m.queue.enqueueTask({ title: "research", kind: "product-hunter.research", agentId: "product-hunter", input: { query: "desk lamp", urls: [], maxCandidates: 1 } });
    await drain(3);
    const done = await m.db.task.findUniqueOrThrow({ where: { id: t.id } });
    expect(done.status).toBe("failed");
    expect(done.attempts).toBe(1);
    expect(done.error).toMatch(/не установлена/);
  });

  it("stops a running task when the user cancels it", async () => {
    const t = await m.queue.enqueueTask({ title: "research", kind: "product-hunter.research", agentId: "product-hunter", input: { query: "desk lamp", urls: [], maxCandidates: 1 } });
    const claimed = (await m.queue.claimNextTask("w"))!;
    const controller = new AbortController();
    controller.abort();
    const outcome = await m.executeTask(claimed, { controller, abortReason: () => "cancel" });
    expect(outcome).toBe("cancelled");
    expect((await m.db.task.findUniqueOrThrow({ where: { id: t.id } })).status).toBe("cancelled");
  });

  it("rejects invalid task input before calling the model", async () => {
    const before = fake.calls.length;
    const t = await m.queue.enqueueTask({ title: "bad", kind: "product-hunter.research", agentId: "product-hunter", input: { nope: true } });
    await drain(2);
    expect((await m.db.task.findUniqueOrThrow({ where: { id: t.id } })).status).toBe("failed");
    expect(fake.calls.length).toBe(before);
  });
});
