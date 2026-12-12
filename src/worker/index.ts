import "./env";
import "@/lib/zod-ru";
/**
 * Background worker: executes queued tasks from SQLite.
 *
 *   npm run worker      (also started automatically by `npm run dev` / `npm start`)
 *
 * - single instance (heartbeat row + PID check)
 * - at most `worker.maxConcurrentTasks` tasks at once, one per agent
 * - promotes tasks whose dependencies are done
 * - aborts tasks the user cancelled
 * - on start: recovers tasks interrupted by a crash
 * - on SIGINT/SIGTERM: stops taking work, returns running tasks to the queue
 */
import os from "node:os";
import { randomUUID } from "node:crypto";
import { db, ensureDbReady } from "@/lib/db";
import { ensureAgentsSeeded } from "@/lib/agents/seed";
import { executeTask } from "@/server/agents/execute";
import { browserStats, closeBrowser } from "@/server/research/browser";
import {
  claimNextTask,
  promotePending,
  recoverInterruptedTasks,
  refreshWorkflow,
} from "@/server/queue/queue";
import { getSettings } from "@/server/settings";
import { systemEvent } from "@/server/logging";
import { errorMessage } from "@/server/errors";
import { pruneCache } from "@/server/external/cache";
import { geminiLimitUntil } from "@/server/ai/gemini";

/** Tasks at once while Gemini answers (free tier). */
const GEMINI_MAX_TASKS = 2;

const VERSION = "0.2.0";
const HEARTBEAT_MS = 3_000;
const TICK_MS = 1_000;
const STALE_MS = 15_000;
const SHUTDOWN_GRACE_MS = 15_000;

const workerId = `${os.hostname()}:${process.pid}:${randomUUID().slice(0, 8)}`;

interface Running {
  taskId: string;
  title: string;
  agentId: string | null;
  controller: AbortController;
  reason: "cancel" | "shutdown" | null;
  promise: Promise<unknown>;
}

const running = new Map<string, Running>();
let stopping = false;
let maxConcurrent = 2;

function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function acquireInstance(): Promise<void> {
  const beat = await db.workerHeartbeat.findUnique({ where: { id: "main" } });
  if (
    beat &&
    beat.pid !== process.pid &&
    Date.now() - beat.lastBeatAt.getTime() < STALE_MS &&
    pidAlive(beat.pid)
  ) {
    console.error(
      `[worker] Уже запущен другой worker (PID ${beat.pid}). Выход.`,
    );
    process.exit(1);
  }
  const now = new Date();
  await db.workerHeartbeat.upsert({
    where: { id: "main" },
    create: {
      id: "main",
      pid: process.pid,
      version: VERSION,
      startedAt: now,
      lastBeatAt: now,
      info: "{}",
    },
    update: {
      pid: process.pid,
      version: VERSION,
      startedAt: now,
      lastBeatAt: now,
      info: "{}",
    },
  });
}

async function heartbeat(): Promise<void> {
  const b = browserStats();
  const info = {
    workerId,
    running: running.size,
    maxConcurrent,
    tasks: [...running.values()].map((r) => ({
      id: r.taskId,
      title: r.title,
      agentId: r.agentId,
    })),
    browserLaunched: b.launched,
    browserPages: b.activePages,
    stopping,
    // the office board shows «Лимит Gemini, продолжу через N с»
    llmLimitUntil: geminiLimitUntil(),
  };
  await db.workerHeartbeat.update({
    where: { id: "main" },
    data: { lastBeatAt: new Date(), info: JSON.stringify(info) },
  });
  // Lease renewal for running tasks.
  if (running.size)
    await db.task.updateMany({
      where: { id: { in: [...running.keys()] } },
      data: { heartbeatAt: new Date() },
    });
}

async function pollCancellations(): Promise<void> {
  if (running.size === 0) return;
  const cancelled = await db.task.findMany({
    where: { id: { in: [...running.keys()] }, cancelRequested: true },
    select: { id: true },
  });
  for (const { id } of cancelled) {
    const r = running.get(id);
    if (r && !r.reason) {
      r.reason = "cancel";
      r.controller.abort(new Error("cancelled"));
    }
  }
}

async function fillSlots(): Promise<void> {
  while (!stopping && running.size < maxConcurrent) {
    const task = await claimNextTask(workerId);
    if (!task) return;
    const controller = new AbortController();
    const entry: Running = {
      taskId: task.id,
      title: task.title,
      agentId: task.agentId,
      controller,
      reason: null,
      promise: Promise.resolve(),
    };
    entry.promise = executeTask(task, {
      controller,
      abortReason: () => entry.reason,
    })
      .then((outcome) => console.log(`[worker] ${task.title} → ${outcome}`))
      .catch((err: unknown) =>
        console.error("[worker] executeTask crashed", err),
      )
      .finally(() => running.delete(task.id));
    running.set(task.id, entry);
  }
}

async function tick(): Promise<void> {
  const [settings, ai] = await Promise.all([
    getSettings("worker"),
    getSettings("ai"),
  ]);
  // Gemini's free tier allows only a few requests a minute: at most two
  // tasks at once (each one also waits for a free request slot)
  maxConcurrent =
    ai.provider === "gemini"
      ? Math.min(settings.maxConcurrentTasks, GEMINI_MAX_TASKS)
      : settings.maxConcurrentTasks;
  await pollCancellations();
  await promotePending();
  await fillSlots();
}

async function shutdown(signal: string): Promise<void> {
  if (stopping) return;
  stopping = true;
  console.log(`[worker] ${signal}: остановка, задач в работе: ${running.size}`);
  for (const r of running.values()) {
    r.reason = "shutdown";
    r.controller.abort(new Error("shutdown"));
  }
  await Promise.race([
    Promise.allSettled([...running.values()].map((r) => r.promise)),
    new Promise((resolve) => setTimeout(resolve, SHUTDOWN_GRACE_MS)),
  ]);
  await closeBrowser();
  try {
    const parents = await db.task.findMany({
      where: {
        kind: "orchestrator.workflow",
        status: { in: ["running", "queued"] },
      },
      select: { id: true },
    });
    for (const p of parents) await refreshWorkflow(p.id);
    await db.workerHeartbeat.update({
      where: { id: "main" },
      data: {
        lastBeatAt: new Date(0),
        info: JSON.stringify({ stopping: true }),
      },
    });
    await systemEvent("info", "worker", "Worker остановлен корректно");
  } catch (err) {
    console.error("[worker] shutdown bookkeeping failed", err);
  }
  await db.$disconnect();
  process.exit(0);
}

async function main(): Promise<void> {
  await ensureDbReady();
  await ensureAgentsSeeded();
  await acquireInstance();
  const recovered = await recoverInterruptedTasks();
  await systemEvent(
    "info",
    "worker",
    `Worker запущен (PID ${process.pid})`,
    recovered,
  );
  if (recovered.requeued || recovered.failed) {
    console.log(
      `[worker] Восстановлено после перезапуска: в очередь ${recovered.requeued}, с ошибкой ${recovered.failed}`,
    );
  }
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  const beatTimer = setInterval(() => {
    heartbeat().catch((err: unknown) =>
      console.error("[worker] heartbeat failed:", errorMessage(err)),
    );
  }, HEARTBEAT_MS);
  beatTimer.unref();
  // expired Tavily/CJ answers: dropped at start and every 6 hours
  const prune = () => pruneCache().catch(() => 0);
  await prune();
  setInterval(() => void prune(), 6 * 60 * 60 * 1000).unref();
  await heartbeat();
  console.log(`[worker] Готов. ID ${workerId}`);

  while (!stopping) {
    try {
      await tick();
    } catch (err) {
      console.error("[worker] tick failed:", errorMessage(err));
    }
    await new Promise((resolve) => setTimeout(resolve, TICK_MS));
  }
}

main().catch(async (err: unknown) => {
  console.error("[worker] fatal:", err);
  await systemEvent(
    "error",
    "worker",
    `Worker аварийно остановлен: ${errorMessage(err)}`,
  ).catch(() => undefined);
  process.exit(1);
});
