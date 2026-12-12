import "server-only";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { hostLabel } from "@/lib/domain/sourced";
import { AppError } from "@/lib/errors";
import { getAgentsOverview } from "@/lib/data/agents";
import { getSystemHealth } from "@/lib/system/health";
import {
  PIPELINE_LABEL,
  marginOf,
  type FeedEvent,
  type HomeSnapshot,
  type PipelineStage,
} from "@/lib/data/home-types";
import { FIRST_IMAGE, thumbOf } from "@/lib/data/images";

const DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
const NOT_WORKFLOW = { kind: { notIn: ["orchestrator.workflow", "orchestrator.report"] } };

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/**
 * Everything the home page shows. Every figure is counted from SQLite on
 * request; when there is nothing yet the page shows an empty state.
 */
export async function getHomeSnapshot(): Promise<HomeSnapshot> {
  await connection();
  const health = await getSystemHealth();
  const database = health.components.find((c) => c.id === "database");
  if (database?.state !== "ok") {
    throw new AppError("DB_UNAVAILABLE", `База данных: ${database?.summary ?? "недоступна"}`, 503, database?.hint);
  }
  const today = startOfDay(new Date());
  const since = new Date(today.getTime() - (DAYS - 1) * DAY_MS);
  const dayIndex = (d: Date) => Math.floor((startOfDay(d).getTime() - since.getTime()) / DAY_MS);

  const [agents, products, pending, oldest, approvalsWeek, best, recentProducts, recentApprovals, recentTasks, market, supplied, ready] =
    await Promise.all([
      getAgentsOverview(),
      db.product.findMany({ select: { createdAt: true, costPrice: true, retailPrice: true } }),
      db.approval.count({ where: { status: "pending" } }),
      db.approval.findFirst({ where: { status: "pending" }, orderBy: { createdAt: "asc" }, select: { createdAt: true } }),
      db.approval.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
      db.product.findMany({
        where: { status: { not: "rejected" } },
        orderBy: [{ score: { sort: "desc", nulls: "last" } }, { researchedAt: "desc" }],
        take: 6,
        include: { task: { select: { agentId: true } }, images: FIRST_IMAGE },
      }),
      db.product.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { task: { select: { agentId: true } } } }),
      db.approval.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
      db.task.findMany({
        where: { ...NOT_WORKFLOW, status: { in: ["completed", "failed"] } },
        orderBy: { updatedAt: "desc" },
        take: 8,
      }),
      db.product.count({ where: { OR: [{ reports: { some: { kind: "market" } } }, { demand: { not: "unknown" } }] } }),
      db.product.count({ where: { suppliers: { some: {} } } }),
      // ready to launch: market checked, margin counted, a supplier and an
      // ad concept on file, and not rejected
      db.product.count({
        where: {
          status: { not: "rejected" },
          retailPrice: { not: null },
          costPrice: { not: null },
          suppliers: { some: {} },
          adConcepts: { some: {} },
          OR: [{ reports: { some: { kind: "market" } } }, { demand: { not: "unknown" } }],
        },
      }),
    ]);

  const originIds = best.flatMap((p) => [p.retailSourceId, p.costSourceId]).filter((x): x is string => Boolean(x));
  const origins = new Map(
    (originIds.length ? await db.source.findMany({ where: { id: { in: originIds } }, select: { id: true, url: true, retrievedAt: true } }) : []).map((s) => [
      s.id,
      { platform: hostLabel(s.url), url: s.url, at: s.retrievedAt.toISOString() },
    ]),
  );
  const originsOf = (p: { retailSourceId: string | null; costSourceId: string | null }) => ({
    retailSource: p.retailSourceId ? (origins.get(p.retailSourceId) ?? null) : null,
    costSource: p.costSourceId ? (origins.get(p.costSourceId) ?? null) : null,
  });

  const foundSeries = new Array<number>(DAYS).fill(0);
  const approvalSeries = new Array<number>(DAYS).fill(0);
  // average margin of everything found up to the end of each day
  const marginSum = new Array<number>(DAYS).fill(0);
  const marginCount = new Array<number>(DAYS).fill(0);
  let before = { sum: 0, n: 0 };
  let sum = 0;
  let counted = 0;
  for (const p of products) {
    const i = dayIndex(p.createdAt);
    if (i >= 0 && i < DAYS) foundSeries[i] += 1;
    const m = marginOf(p.costPrice, p.retailPrice);
    if (m === null) continue;
    sum += m;
    counted += 1;
    if (i < 0) before = { sum: before.sum + m, n: before.n + 1 };
    else if (i < DAYS) {
      marginSum[i] += m;
      marginCount[i] += 1;
    }
  }
  const marginSeries: (number | null)[] = [];
  let acc = before;
  for (let i = 0; i < DAYS; i++) {
    acc = { sum: acc.sum + marginSum[i], n: acc.n + marginCount[i] };
    marginSeries.push(acc.n ? acc.sum / acc.n : null);
  }
  for (const a of approvalsWeek) {
    const i = dayIndex(a.createdAt);
    if (i >= 0 && i < DAYS) approvalSeries[i] += 1;
  }

  const feed: FeedEvent[] = [
    ...recentProducts.map((p) => ({
      id: `p-${p.id}`,
      kind: "found" as const,
      at: p.createdAt.toISOString(),
      agentId: p.task?.agentId ?? null,
      subject: p.name,
      href: `/products/${p.id}`,
    })),
    ...recentApprovals.map((a) => ({
      id: `a-${a.id}`,
      kind: "approval" as const,
      at: a.createdAt.toISOString(),
      agentId: a.agentId,
      subject: a.title,
      action: a.actionType,
      pending: a.status === "pending",
      href: "/approvals",
    })),
    ...recentTasks.map((t) => ({
      id: `t-${t.id}`,
      kind: t.status === "failed" ? ("failed" as const) : ("done" as const),
      at: (t.completedAt ?? t.updatedAt).toISOString(),
      agentId: t.agentId,
      subject: t.title,
      href: `/tasks/${t.id}`,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8);

  const counts: Record<PipelineStage["key"], number> = {
    found: products.length,
    market,
    margin: products.filter((p) => marginOf(p.costPrice, p.retailPrice) !== null).length,
    supplier: supplied,
    ready,
  };

  return {
    generatedAt: new Date().toISOString(),
    demo: false,
    days: Array.from({ length: DAYS }, (_, i) =>
      new Date(since.getTime() + i * DAY_MS).toLocaleDateString("ru-RU", { day: "numeric", month: "short" }),
    ),
    found: { total: products.length, today: foundSeries[DAYS - 1], series: foundSeries },
    margin: { avg: counted ? sum / counted : null, counted, series: marginSeries },
    approvals: { pending, oldestAt: oldest?.createdAt.toISOString() ?? null, series: approvalSeries },
    agents,
    best: best.map((p) => ({
      ...originsOf(p),
      id: p.id,
      name: p.name,
      category: p.category,
      costPrice: p.costPrice,
      retailPrice: p.retailPrice,
      currency: p.currency,
      // margin only from two sourced prices
      margin: p.retailSourceId && p.costSourceId && origins.has(p.retailSourceId) && origins.has(p.costSourceId) ? marginOf(p.costPrice, p.retailPrice) : null,
      demand: p.demand,
      demandBasis: p.demandBasis,
      score: p.score,
      thumb: thumbOf(p.images),
      agentId: p.task?.agentId ?? null,
    })),
    feed,
    pipeline: (Object.keys(PIPELINE_LABEL) as PipelineStage["key"][]).map((key) => ({
      key,
      label: PIPELINE_LABEL[key],
      value: counts[key],
    })),
  };
}
