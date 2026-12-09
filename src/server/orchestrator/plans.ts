import { z } from "zod";
import type { AgentId } from "@/lib/agents/registry";

export const INTENTS = ["product_research", "market_analysis", "supplier_search", "ad_strategy", "profit", "store"] as const;
export const IntentSchema = z.enum(INTENTS);
export type Intent = z.infer<typeof IntentSchema>;

export const INTENT_LABEL: Record<Intent, string> = {
  product_research: "Полное исследование товаров",
  market_analysis: "Анализ рынка",
  supplier_search: "Поиск поставщиков",
  ad_strategy: "Рекламная стратегия",
  profit: "Unit economics",
  store: "Подготовка магазина",
};

export interface PlanStep {
  key: string;
  kind: string;
  agentId: AgentId | null;
  title: string;
  dependsOn: string[];
  input: Record<string, unknown>;
}

export interface PlanParams {
  query: string;
  urls: string[];
  productIds: string[];
  subject?: string;
  topN: number;
}

/**
 * Static DAG templates. The orchestrator only chooses a template and fills
 * parameters, so plans are always acyclic and bounded (no agent loops).
 */
export function buildPlan(intent: Intent, p: PlanParams): PlanStep[] {
  const target = { productIds: p.productIds, subject: p.subject, urls: p.urls, topN: p.topN };
  const report = (deps: string[]): PlanStep => ({
    key: "report",
    kind: "orchestrator.report",
    agentId: null,
    title: "Итоговый отчёт",
    dependsOn: deps,
    input: {},
  });
  switch (intent) {
    case "product_research":
      return [
        { key: "hunt", kind: "product-hunter.research", agentId: "product-hunter", title: `Поиск товаров: ${p.query}`, dependsOn: [], input: { query: p.query, urls: p.urls, maxCandidates: 5 } },
        { key: "market", kind: "market-analyst.analyze", agentId: "market-analyst", title: "Анализ рынка лучших кандидатов", dependsOn: ["hunt"], input: { topN: p.topN } },
        { key: "suppliers", kind: "supplier-manager.find", agentId: "supplier-manager", title: "Поиск поставщиков", dependsOn: ["market"], input: { topN: p.topN } },
        { key: "ads", kind: "ad-strategist.concepts", agentId: "ad-strategist", title: "Рекламные концепции", dependsOn: ["market"], input: { topN: p.topN } },
        { key: "profit", kind: "profit-analyst.calculate", agentId: "profit-analyst", title: "Unit economics", dependsOn: ["suppliers"], input: { topN: p.topN } },
        { key: "store", kind: "store-manager.plan", agentId: "store-manager", title: "Материалы для магазина", dependsOn: ["market", "ads"], input: { topN: p.topN } },
        report(["hunt", "market", "suppliers", "ads", "profit", "store"]),
      ];
    case "market_analysis":
      return [
        { key: "market", kind: "market-analyst.analyze", agentId: "market-analyst", title: "Анализ рынка", dependsOn: [], input: target },
        report(["market"]),
      ];
    case "supplier_search":
      return [
        { key: "suppliers", kind: "supplier-manager.find", agentId: "supplier-manager", title: "Поиск поставщиков", dependsOn: [], input: target },
        { key: "profit", kind: "profit-analyst.calculate", agentId: "profit-analyst", title: "Unit economics", dependsOn: ["suppliers"], input: { topN: p.topN } },
        report(["suppliers", "profit"]),
      ];
    case "ad_strategy":
      return [
        { key: "ads", kind: "ad-strategist.concepts", agentId: "ad-strategist", title: "Рекламные концепции", dependsOn: [], input: target },
        report(["ads"]),
      ];
    case "profit":
      return [
        { key: "profit", kind: "profit-analyst.calculate", agentId: "profit-analyst", title: "Unit economics", dependsOn: [], input: target },
        report(["profit"]),
      ];
    case "store":
      return [
        { key: "store", kind: "store-manager.plan", agentId: "store-manager", title: "Материалы для магазина", dependsOn: [], input: target },
        report(["store"]),
      ];
  }
}

/** Keyword fallback when the model is unavailable for planning. */
export function guessIntent(goal: string): Intent {
  const g = goal.toLowerCase();
  if (/поставщик|supplier|wholesale|aliexpress|alibaba/.test(g)) return "supplier_search";
  if (/реклам|креатив|hook|tiktok|ads|ugc/.test(g)) return "ad_strategy";
  if (/прибыл|маржин|unit|economics|cpa|roas|экономик/.test(g)) return "profit";
  if (/магазин|store|product page|описани|faq|чек-лист/.test(g)) return "store";
  if (/рынок|конкурент|market|спрос|competitor/.test(g) && !/найд|find|товар/.test(g)) return "market_analysis";
  return "product_research";
}
