import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { ensureAgentsSeeded } from "@/lib/agents/seed";
import {
  DuplicateTaskError,
  cancelTask,
  claimNextTask,
  completeTask,
  enqueueTask,
  failTask,
  promotePending,
  recoverInterruptedTasks,
  requeueTask,
  retryTask,
} from "@/server/queue/queue";

/** Queue semantics against a real migrated SQLite file. */
beforeEach(async () => {
  await ensureAgentsSeeded();
  await db.agent.updateMany({ data: { enabled: true, maxRetries: 2 } });
  await db.approval.deleteMany();
  await db.taskLog.deleteMany();
  await db.taskDependency.deleteMany();
  await db.task.deleteMany();
});

afterAll(async () => {
  await db.$disconnect();
});

const task = (title: string, extra: Partial<Parameters<typeof enqueueTask>[0]> = {}) =>
  enqueueTask({ title, kind: "market-analyst.analyze", agentId: "market-analyst", ...extra });

describe("enqueue", () => {
  it("derives maxAttempts from the agent's retry setting", async () => {
    await db.agent.update({ where: { id: "market-analyst" }, data: { maxRetries: 4 } });
    expect((await task("a")).maxAttempts).toBe(5);
  });

  it("refuses duplicates while the first one is active, allows them afterwards", async () => {
    const first = await task("a", { dedupeKey: "k1" });
    await expect(task("again", { dedupeKey: "k1" })).rejects.toBeInstanceOf(DuplicateTaskError);
    await db.task.update({ where: { id: first.id }, data: { status: "completed" } });
    await expect(task("again", { dedupeKey: "k1" })).resolves.toMatchObject({ status: "queued" });
  });

  it("starts tasks with dependencies as pending", async () => {
    const a = await task("a");
    const b = await task("b", { agentId: "ad-strategist", kind: "ad-strategist.concepts", dependsOn: [a.id] });
    expect(b.status).toBe("pending");
  });
});

describe("claim", () => {
  it("never hands the same task to two workers", async () => {
    await task("only");
    const [x, y] = await Promise.all([claimNextTask("w1"), claimNextTask("w2")]);
    expect([x, y].filter(Boolean)).toHaveLength(1);
    expect(await db.task.count({ where: { status: "running" } })).toBe(1);
  });

  it("runs at most one task per agent and follows priority", async () => {
    await task("low", { priority: 0 });
    await task("high", { priority: 3 });
    await enqueueTask({ title: "other agent", kind: "profit-analyst.calculate", agentId: "profit-analyst" });
    const first = await claimNextTask("w");
    expect(first?.title).toBe("high");
    expect(first?.attempts).toBe(1);
    const second = await claimNextTask("w");
    expect(second?.title).toBe("other agent");
    expect(await claimNextTask("w")).toBeNull();
  });

  it("skips disabled agents", async () => {
    await db.agent.update({ where: { id: "market-analyst" }, data: { enabled: false } });
    await task("x");
    expect(await claimNextTask("w")).toBeNull();
  });
});

describe("retries", () => {
  it("backs off exponentially and fails after the last attempt", async () => {
    await db.agent.update({ where: { id: "market-analyst" }, data: { maxRetries: 1 } });
    const t = await task("flaky");
    await claimNextTask("w");
    expect(await failTask(t.id, "timeout", true)).toBe("retry");
    const queued = await db.task.findUniqueOrThrow({ where: { id: t.id } });
    expect(queued.status).toBe("queued");
    expect(queued.nextRunAt!.getTime() - Date.now()).toBeGreaterThan(10_000);
    expect(await claimNextTask("w")).toBeNull(); // not before nextRunAt

    await db.task.update({ where: { id: t.id }, data: { nextRunAt: new Date(Date.now() - 1) } });
    const again = await claimNextTask("w");
    expect(again?.attempts).toBe(2);
    expect(await failTask(t.id, "timeout", true)).toBe("failed");
    expect((await db.task.findUniqueOrThrow({ where: { id: t.id } })).status).toBe("failed");
  });

  it("does not retry non-retryable errors", async () => {
    const t = await task("bad input");
    await claimNextTask("w");
    expect(await failTask(t.id, "invalid", false)).toBe("failed");
  });

  it("manual retry reopens a failed task", async () => {
    const t = await task("x");
    await claimNextTask("w");
    await failTask(t.id, "boom", false);
    await retryTask(t.id);
    expect((await db.task.findUniqueOrThrow({ where: { id: t.id } })).status).toBe("queued");
  });
});

describe("dependencies and workflows", () => {
  async function workflow() {
    const parent = await enqueueTask({ title: "wf", kind: "orchestrator.workflow" });
    const a = await task("research", { parentId: parent.id });
    const b = await enqueueTask({ title: "ads", kind: "ad-strategist.concepts", agentId: "ad-strategist", parentId: parent.id, dependsOn: [a.id] });
    const r = await enqueueTask({ title: "report", kind: "orchestrator.report", parentId: parent.id, dependsOn: [a.id, b.id] });
    return { parent, a, b, r };
  }

  it("queues dependents only after their prerequisites complete", async () => {
    const { a, b } = await workflow();
    await promotePending();
    expect((await db.task.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("pending");
    await claimNextTask("w");
    await completeTask(a.id, { ok: true });
    await promotePending();
    expect((await db.task.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("queued");
  });

  it("шаг упал → зависимые и отчёт отменены, отчёт называет причину, миссия не «Готово»", async () => {
    const { parent, a, b, r } = await workflow();
    await claimNextTask("w");
    await failTask(a.id, "Gemini не принял формат ответа", false, undefined, "400 too many states");
    await promotePending();
    await promotePending();
    expect((await db.task.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("cancelled");
    const report = await db.task.findUniqueOrThrow({ where: { id: r.id } });
    expect(report.status).toBe("cancelled");
    expect(report.error).toBe("Не удалось: «research» завершился с ошибкой (Gemini не принял формат ответа)");
    expect((await db.task.findUniqueOrThrow({ where: { id: parent.id } })).status).toBe("failed");
  });

  it("the report runs on partial results when at least one step completed", async () => {
    const parent = await enqueueTask({ title: "wf", kind: "orchestrator.workflow" });
    const a = await task("research", { parentId: parent.id });
    const b = await enqueueTask({ title: "ads", kind: "ad-strategist.concepts", agentId: "ad-strategist", parentId: parent.id });
    const r = await enqueueTask({ title: "report", kind: "orchestrator.report", parentId: parent.id, dependsOn: [a.id, b.id] });
    await claimNextTask("w");
    await claimNextTask("w");
    await completeTask(a.id, { ok: true });
    await failTask(b.id, "boom", false);
    await promotePending();
    expect((await db.task.findUniqueOrThrow({ where: { id: r.id } })).status).toBe("queued");
  });

  it("retrying the failed step reopens the whole chain and the report", async () => {
    const { a, b, r } = await workflow();
    await claimNextTask("w");
    await failTask(a.id, "boom", false);
    await promotePending();
    await promotePending();
    await retryTask(a.id);
    expect((await db.task.findUniqueOrThrow({ where: { id: a.id } })).status).toBe("queued");
    expect((await db.task.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("pending");
    expect((await db.task.findUniqueOrThrow({ where: { id: r.id } })).status).toBe("pending");
  });

  it("cancelling a workflow cancels queued steps and flags running ones", async () => {
    const { parent, a, b, r } = await workflow();
    await claimNextTask("w");
    await cancelTask(parent.id);
    const [ra, rb, rr] = await Promise.all([a, b, r].map((t) => db.task.findUniqueOrThrow({ where: { id: t.id } })));
    expect(ra.status).toBe("running");
    expect(ra.cancelRequested).toBe(true);
    expect(rb.status).toBe("cancelled");
    expect(rr.status).toBe("cancelled");
  });
});

describe("restart recovery", () => {
  it("returns interrupted tasks to the queue and fails exhausted ones", async () => {
    const a = await task("a");
    const b = await enqueueTask({ title: "b", kind: "profit-analyst.calculate", agentId: "profit-analyst", maxAttempts: 1 });
    await claimNextTask("w");
    await claimNextTask("w");
    const res = await recoverInterruptedTasks();
    expect(res).toEqual({ requeued: 1, failed: 1 });
    expect((await db.task.findUniqueOrThrow({ where: { id: a.id } })).status).toBe("queued");
    expect((await db.task.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("failed");
  });

  it("graceful shutdown requeues without spending an attempt", async () => {
    const a = await task("a");
    await claimNextTask("w");
    await requeueTask(a.id, "Worker остановлен");
    const t = await db.task.findUniqueOrThrow({ where: { id: a.id } });
    expect(t.status).toBe("queued");
    expect(t.attempts).toBe(0);
  });
});
