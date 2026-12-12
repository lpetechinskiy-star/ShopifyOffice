import type { TaskRunner } from "@/server/agents/types";
import { productHunter } from "@/server/agents/product-hunter";
import { marketAnalyst } from "@/server/agents/market-analyst";
import { supplierManager } from "@/server/agents/supplier-manager";
import { adStrategist } from "@/server/agents/ad-strategist";
import { profitAnalyst } from "@/server/agents/profit-analyst";
import { storeManager } from "@/server/agents/store-manager";
import { orchestratorReport } from "@/server/orchestrator/report";
import { productImagesRunner } from "@/server/images/runner";
import type { AgentId } from "@/lib/agents/registry";

/** Every task kind the worker can execute. */
export const RUNNERS: Record<string, TaskRunner<never, unknown>> = Object.fromEntries(
  [productHunter, marketAnalyst, supplierManager, adStrategist, profitAnalyst, storeManager, orchestratorReport, productImagesRunner].map((r) => [
    r.kind,
    r as TaskRunner<never, unknown>,
  ]),
);

export function getRunner(kind: string): TaskRunner<never, unknown> | undefined {
  return RUNNERS[kind];
}

/** The "main" task kind of each agent (used for test tasks from the agent page). */
export const PRIMARY_KIND: Record<AgentId, string> = {
  "product-hunter": productHunter.kind,
  "market-analyst": marketAnalyst.kind,
  "supplier-manager": supplierManager.kind,
  "ad-strategist": adStrategist.kind,
  "profit-analyst": profitAnalyst.kind,
  "store-manager": storeManager.kind,
};
