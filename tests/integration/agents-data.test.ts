import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { ensureAgentsSeeded, getAgentDetail, getAgentsOverview } from "@/lib/data/agents";
import { getOfficeSnapshot } from "@/lib/data/office";

/**
 * Runs against a real, freshly migrated SQLite file (see global-setup.ts):
 * verifies the office reflects actual task rows and nothing else.
 */
beforeEach(async () => {
  await ensureAgentsSeeded();
  await db.approval.deleteMany();
  await db.taskLog.deleteMany();
  await db.task.deleteMany();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("agents data layer", () => {
  it("seeds six agents idempotently", async () => {
    await ensureAgentsSeeded();
    expect(await db.agent.count()).toBe(6);
  });

  it("shows every agent idle when there are no tasks", async () => {
    const overview = await getAgentsOverview();
    expect(overview).toHaveLength(6);
    expect(overview.every((a) => a.activity === "idle" && a.activeTask === null)).toBe(true);
  });

  it("derives working / queued / error from real tasks", async () => {
    await db.task.create({
      data: { title: "Find products", agentId: "product-hunter", status: "working", progress: 40, startedAt: new Date() },
    });
    await db.task.create({ data: { title: "Compute margins", agentId: "profit-analyst", status: "queued" } });
    await db.task.create({ data: { title: "Scan ads", agentId: "ad-strategist", status: "failed", error: "Timeout" } });

    const overview = await getAgentsOverview();
    const by = Object.fromEntries(overview.map((a) => [a.id, a]));
    expect(by["product-hunter"].activity).toBe("working");
    expect(by["product-hunter"].activeTask?.progress).toBe(40);
    expect(by["profit-analyst"].activity).toBe("queued");
    expect(by["ad-strategist"].activity).toBe("error");
    expect(by["store-manager"].activity).toBe("idle");
  });

  it("shows waiting approval for pending approvals", async () => {
    await db.approval.create({
      data: {
        agentId: "supplier-manager",
        actionType: "send_email",
        title: "Email supplier",
        reason: "Ask MOQ",
        payload: "{}",
        payloadHash: "x",
      },
    });
    const overview = await getAgentsOverview();
    expect(overview.find((a) => a.id === "supplier-manager")?.activity).toBe("waiting_approval");
  });

  it("computes agent statistics from finished tasks", async () => {
    const start = new Date(Date.now() - 10_000);
    await db.task.create({
      data: { title: "a", agentId: "market-analyst", status: "completed", startedAt: start, completedAt: new Date(start.getTime() + 4000) },
    });
    await db.task.create({ data: { title: "b", agentId: "market-analyst", status: "failed", error: "boom" } });
    const d = await getAgentDetail("market-analyst");
    expect(d.stats.total).toBe(2);
    expect(d.stats.completed).toBe(1);
    expect(d.stats.successRate).toBe(0.5);
    expect(d.stats.avgDurationMs).toBe(4000);
    expect(d.errors[0]?.message).toBe("boom");
  });

  it("builds the wall screen only from database rows", async () => {
    const empty = await getOfficeSnapshot();
    expect(empty.demo).toBe(false);
    expect(empty.screen.workingTasks).toHaveLength(0);
    expect(empty.screen.queuedCount).toBe(0);
    expect(empty.screen.products.total).toBe(0);

    await db.task.create({ data: { title: "Research", agentId: "market-analyst", status: "working", startedAt: new Date() } });
    const snap = await getOfficeSnapshot();
    expect(snap.screen.workingTasks.map((t) => t.title)).toEqual(["Research"]);
    expect(snap.screen.activeAgents).toBe(1);
  });
});
