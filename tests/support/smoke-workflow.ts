/**
 * End-to-end smoke run of the agent engine without real Ollama:
 *   DATABASE_URL=file:./data/test/smoke.db npx tsx tests/support/smoke-workflow.ts
 * Starts a fake Ollama, creates a workflow through the orchestrator, runs
 * the real worker process and prints the resulting DAG.
 */
import { spawn } from "node:child_process";
import { startFakeOllama } from "./fake-ollama";

async function main() {
  const fake = await startFakeOllama({ delayMs: 200 });
  process.env.OLLAMA_URL = fake.url;
  const { db } = await import("@/lib/db");
  const { saveSettings } = await import("@/server/settings");
  const { createWorkflowFromGoal } = await import("@/server/orchestrator/planner");

  await saveSettings("ai", { model: "qwen2.5:3b" });
  const wf = await createWorkflowFromGoal({ goal: "Найди 3 evergreen товара для дома для рынка США" });
  console.log("workflow", wf);

  const worker = spawn("npx", ["tsx", "src/worker/index.ts"], { env: { ...process.env, OLLAMA_URL: fake.url }, stdio: "inherit", detached: true });
  const deadline = Date.now() + 120_000;
  for (;;) {
    const w = await db.task.findUniqueOrThrow({ where: { id: wf.workflowId } });
    if (["completed", "failed", "cancelled"].includes(w.status) || Date.now() > deadline) break;
    await new Promise((r) => setTimeout(r, 1000));
  }
  // npx does not forward signals: stop the whole process group.
  process.kill(-worker.pid!, "SIGTERM");
  await new Promise((r) => worker.on("exit", r));
  const tasks = await db.task.findMany({ where: { OR: [{ id: wf.workflowId }, { parentId: wf.workflowId }] }, orderBy: { createdAt: "asc" } });
  for (const t of tasks) console.log(t.status.padEnd(17), t.kind.padEnd(26), t.attempts, t.error ?? "");
  console.log("llm calls", fake.calls.length, "products", await db.product.count(), "reports", await db.report.count(), "approvals", await db.approval.count());
  await fake.close();
  await db.$disconnect();
}

void main();
