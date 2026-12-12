/** DTOs of the home page (client-safe). Dates are ISO strings. */
import type { AgentOverview } from "@/lib/data/types";

export interface BestFind {
  id: string;
  name: string;
  category: string | null;
  costPrice: number | null;
  retailPrice: number | null;
  currency: string;
  /** (retail − cost) / retail, only when both prices are known */
  margin: number | null;
  /** low | medium | high | unknown */
  demand: string;
  demandBasis: string;
  score: number | null;
  /** the agent whose task created the product, when known */
  /** local 160 px preview, null when the product has no picture */
  thumb?: string | null;
  agentId: string | null;
  /** where and when each price was read (null = no source → «нет данных»; absent in the demo) */
  retailSource?: PriceOrigin | null;
  costSource?: PriceOrigin | null;
}

export interface PriceOrigin {
  platform: string;
  url: string;
  at: string;
}

export type FeedKind = "found" | "approval" | "done" | "failed";

export interface FeedEvent {
  id: string;
  kind: FeedKind;
  at: string;
  agentId: string | null;
  /** product name, task title or approval title */
  subject: string;
  /** approval action type (send_email, publish, …) */
  action?: string;
  /** approval still waiting for the owner */
  pending?: boolean;
  href: string;
}

export interface PipelineStage {
  key: "found" | "market" | "margin" | "supplier" | "ready";
  label: string;
  value: number;
}

export interface HomeSnapshot {
  generatedAt: string;
  demo: boolean;
  /** the last seven days, oldest first (labels like «5 дек») */
  days: string[];
  found: { total: number; today: number; series: number[] };
  margin: { avg: number | null; counted: number; series: (number | null)[] };
  approvals: { pending: number; oldestAt: string | null; series: number[] };
  agents: AgentOverview[];
  best: BestFind[];
  feed: FeedEvent[];
  pipeline: PipelineStage[];
}

export const PIPELINE_LABEL: Record<PipelineStage["key"], string> = {
  found: "Найдено",
  market: "Проверен рынок",
  margin: "Посчитана маржа",
  supplier: "Есть поставщик",
  ready: "Готов к запуску",
};

export function marginOf(cost: number | null, retail: number | null): number | null {
  if (cost === null || retail === null || !(retail > 0)) return null;
  return (retail - cost) / retail;
}
