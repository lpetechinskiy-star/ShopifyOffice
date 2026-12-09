import { getAgentDefinition, type AgentId } from "@/lib/agents/registry";
import { PRIMARY_KIND } from "@/server/agents";
import { dedupeKeyFor, enqueueTask } from "@/server/queue/queue";

export interface LaunchParams {
  /** Product Hunter: search topic. Other agents: free-text product when no product ids */
  text?: string;
  urls?: string[];
  productIds?: string[];
  storeUrl?: string;
  overrides?: Record<string, number | null>;
}

/**
 * Queues a single agent task outside a workflow (agent page "test task",
 * per-product actions, URL analysis). Same task kinds as the orchestrator
 * uses, so the results land in the same tables.
 */
export async function launchAgentTask(agentId: AgentId, p: LaunchParams) {
  const def = getAgentDefinition(agentId)!;
  const urls = p.urls ?? [];
  const productIds = p.productIds ?? [];
  const text = p.text?.trim() || undefined;
  let input: Record<string, unknown>;
  let title: string;
  if (agentId === "product-hunter") {
    if (!text && urls.length === 0) throw new Error("Укажите тему поиска или ссылки на товары");
    input = { query: text ?? "products from provided URLs", urls, maxCandidates: 3 };
    title = `Поиск товаров: ${text ?? `${urls.length} ссылок`}`;
  } else {
    if (!text && productIds.length === 0 && urls.length === 0) throw new Error("Укажите товар, выберите его из базы или добавьте ссылки");
    input = { productIds, subject: productIds.length ? undefined : text, urls, topN: 2 };
    if (agentId === "store-manager" && p.storeUrl) input.storeUrl = p.storeUrl;
    if (agentId === "profit-analyst" && p.overrides) input.overrides = p.overrides;
    title = `${def.role}: ${text ?? (productIds.length ? `товаров: ${productIds.length}` : `${urls.length} ссылок`)}`;
  }
  return enqueueTask({
    title: title.length > 90 ? `${title.slice(0, 87)}…` : title,
    kind: PRIMARY_KIND[agentId],
    agentId,
    input,
    priority: 2,
    dedupeKey: dedupeKeyFor(["agent", agentId, input]),
  });
}
