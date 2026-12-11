/**
 * DEMO MODE ONLY. Illustrative figures for the home page, so its charts and
 * animations can be seen before real work exists. Never written to the
 * database; every block shows a «Демо» label while it is on screen.
 */
import { buildDemoSnapshot } from "@/components/office/demo-data";
import {
  PIPELINE_LABEL,
  marginOf,
  type BestFind,
  type FeedEvent,
  type HomeSnapshot,
  type PipelineStage,
} from "@/lib/data/home-types";

const DAY_MS = 24 * 60 * 60 * 1000;

function find(
  id: string,
  name: string,
  category: string,
  cost: number,
  retail: number,
  demand: string,
  agentId: string,
  score: number,
): BestFind {
  return {
    id,
    name,
    category,
    costPrice: cost,
    retailPrice: retail,
    currency: "USD",
    margin: marginOf(cost, retail),
    demand,
    demandBasis: "estimate",
    score,
    agentId,
  };
}

const BEST: BestFind[] = [
  find("demo-p1", "Щётка для шерсти с мебели", "Питомцы", 3.2, 18.9, "high", "product-hunter", 86),
  find("demo-p2", "Корректор осанки", "Здоровье", 5.8, 24.5, "high", "product-hunter", 81),
  find("demo-p3", "Органайзер для кабелей", "Дом", 1.9, 12.0, "medium", "market-analyst", 74),
  find("demo-p4", "Лампа для чтения на клипсе", "Электроника", 4.4, 16.0, "medium", "product-hunter", 69),
  find("demo-p5", "Силиконовые крышки для посуды", "Кухня", 2.6, 9.9, "low", "product-hunter", 58),
];

export function buildDemoHome(tick: number): HomeSnapshot {
  const office = buildDemoSnapshot(tick);
  const now = Date.now();
  const ago = (min: number) => new Date(now - min * 60_000).toISOString();
  // a new find every ~20 s keeps the feed moving
  const extra = Math.floor(tick / 10);
  const feed: FeedEvent[] = [
    ...(extra > 0
      ? [
          {
            id: `demo-f-live-${extra}`,
            kind: "found" as const,
            at: ago(0),
            agentId: "product-hunter",
            subject: BEST[extra % BEST.length].name,
            href: "/products",
          },
        ]
      : []),
    { id: "demo-f1", kind: "found", at: ago(4), agentId: "product-hunter", subject: BEST[0].name, href: "/products" },
    { id: "demo-f2", kind: "approval", at: ago(11), agentId: "supplier-manager", subject: "Запрос образца у поставщика", action: "send_email", pending: true, href: "/approvals" },
    { id: "demo-f3", kind: "done", at: ago(26), agentId: "market-analyst", subject: "Анализ конкурентов: корректор осанки", href: "/tasks" },
    { id: "demo-f4", kind: "found", at: ago(41), agentId: "product-hunter", subject: BEST[1].name, href: "/products" },
    { id: "demo-f5", kind: "done", at: ago(63), agentId: "profit-analyst", subject: "Юнит-экономика: органайзер", href: "/tasks" },
    { id: "demo-f6", kind: "approval", at: ago(95), agentId: "ad-strategist", subject: "Запуск тестовой кампании", action: "launch_ads", pending: true, href: "/approvals" },
  ];
  const counts: Record<PipelineStage["key"], number> = { found: 23 + extra, market: 14, margin: 9, supplier: 5, ready: 2 };
  return {
    generatedAt: new Date().toISOString(),
    demo: true,
    days: Array.from({ length: 7 }, (_, i) =>
      new Date(now - (6 - i) * DAY_MS).toLocaleDateString("ru-RU", { day: "numeric", month: "short" }),
    ),
    found: { total: 23 + extra, today: 4 + extra, series: [2, 5, 3, 1, 4, 4, 4 + extra] },
    margin: { avg: 0.58, counted: 9, series: [0.49, 0.51, 0.52, 0.55, 0.54, 0.57, 0.58] },
    approvals: { pending: 2, oldestAt: ago(95), series: [0, 1, 0, 2, 1, 0, 2] },
    agents: office.agents,
    best: BEST,
    feed: feed.slice(0, 8),
    pipeline: (Object.keys(PIPELINE_LABEL) as PipelineStage["key"][]).map((key) => ({ key, label: PIPELINE_LABEL[key], value: counts[key] })),
  };
}
