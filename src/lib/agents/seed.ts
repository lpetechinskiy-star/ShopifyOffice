import { db, ensureDbReady } from "@/lib/db";
import { AGENT_IDS } from "@/lib/agents/registry";

const globalForSeed = globalThis as unknown as { __agentsSeeded?: Promise<void> };

/** Creates the six agent rows on first use. Idempotent and race-safe. */
export function ensureAgentsSeeded(): Promise<void> {
  globalForSeed.__agentsSeeded ??= (async () => {
    await ensureDbReady();
    const existing = await db.agent.findMany({ select: { id: true } });
    const have = new Set(existing.map((a) => a.id));
    const missing = AGENT_IDS.filter((id) => !have.has(id));
    for (const id of missing) {
      await db.agent.upsert({ where: { id }, create: { id }, update: {} });
    }
  })().catch((err: unknown) => {
    globalForSeed.__agentsSeeded = undefined;
    throw err;
  });
  return globalForSeed.__agentsSeeded;
}
