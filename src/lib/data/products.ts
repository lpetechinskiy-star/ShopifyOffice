import "server-only";
import { connection } from "next/server";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { PRODUCT_STATUSES } from "@/lib/domain/product";
import type { ScoreBreakdown } from "@/lib/domain/scoring";
import { FIRST_IMAGE, thumbOf, toPicture } from "@/lib/data/images";

export function jsonArray(raw: string | null | undefined): string[] {
  try {
    const v: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function jsonValue(raw: string | null | undefined): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export interface ProductFilters {
  status?: string;
  q?: string;
  sort?: string;
}

const SORTS: Record<string, Prisma.ProductOrderByWithRelationInput[]> = {
  score: [{ score: { sort: "desc", nulls: "last" } }, { researchedAt: "desc" }],
  newest: [{ researchedAt: "desc" }],
  name: [{ name: "asc" }],
  price: [{ retailPrice: { sort: "asc", nulls: "last" } }],
};

export async function listProducts(f: ProductFilters) {
  await connection();
  const where: Prisma.ProductWhereInput = {};
  if (f.status && (PRODUCT_STATUSES as readonly string[]).includes(f.status)) where.status = f.status;
  if (f.q) where.OR = [{ name: { contains: f.q } }, { category: { contains: f.q } }, { problem: { contains: f.q } }, { description: { contains: f.q } }];
  const [rows, counts] = await Promise.all([
    db.product.findMany({
      where,
      orderBy: SORTS[f.sort ?? "score"] ?? SORTS.score,
      take: 200,
      include: { images: FIRST_IMAGE, _count: { select: { sources: { where: { status: "ok" } }, suppliers: true, adConcepts: true } } },
    }),
    db.product.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const retailIds = rows.map((p) => p.retailSourceId).filter((x): x is string => Boolean(x));
  const retailSources = retailIds.length
    ? new Map((await db.source.findMany({ where: { id: { in: retailIds } }, select: { id: true, url: true, retrievedAt: true } })).map((s) => [s.id, s]))
    : new Map<string, { id: string; url: string; retrievedAt: Date }>();
  return {
    products: rows.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      problem: p.problem,
      status: p.status,
      score: p.score,
      retailPrice: p.retailPrice,
      /** where and when the retail price was read; null = no source → «нет данных» */
      retailSource: p.retailSourceId ? (retailSources.get(p.retailSourceId) ?? null) : null,
      costPrice: p.costPrice,
      currency: p.currency,
      demand: p.demand,
      demandBasis: p.demandBasis,
      competition: p.competition,
      competitionBasis: p.competitionBasis,
      thumb: thumbOf(p.images),
      researchedAt: p.researchedAt.toISOString(),
      sources: p._count.sources,
      suppliers: p._count.suppliers,
      concepts: p._count.adConcepts,
    })),
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Record<string, number>,
  };
}
export type ProductListItem = Awaited<ReturnType<typeof listProducts>>["products"][number];

export async function getProductDetail(id: string) {
  await connection();
  const p = await db.product.findUnique({
    where: { id },
    include: {
      sources: { orderBy: { retrievedAt: "desc" } },
      facts: { orderBy: { createdAt: "desc" }, include: { source: { select: { url: true } } } },
      suppliers: { orderBy: [{ unitPrice: { sort: "asc", nulls: "last" } }] },
      adConcepts: { orderBy: { createdAt: "desc" } },
      reports: { orderBy: { createdAt: "desc" } },
      task: { select: { id: true, title: true } },
      images: { orderBy: { position: "asc" } },
      prices: { orderBy: [{ kind: "asc" }, { amount: "asc" }] },
    },
  });
  if (!p) return null;
  const [retailSource, costSource, activeTasks] = await Promise.all([
    p.retailSourceId ? db.source.findUnique({ where: { id: p.retailSourceId }, select: { url: true, retrievedAt: true } }) : null,
    p.costSourceId ? db.source.findUnique({ where: { id: p.costSourceId }, select: { url: true, retrievedAt: true } }) : null,
    db.task.findMany({ where: { status: { in: ["pending", "queued", "running"] }, input: { contains: p.id } }, select: { id: true, title: true, status: true } }),
  ]);
  return {
    product: p,
    breakdown: jsonValue(p.scoreBreakdown) as ScoreBreakdown | null,
    advantages: jsonArray(p.advantages),
    risks: jsonArray(p.risks),
    competitors: jsonArray(p.competitors),
    retailSource,
    costSource,
    activeTasks,
    reports: p.reports.map((r) => ({ ...r, data: jsonValue(r.data) })),
    pictures: p.images.map(toPicture),
  };
}
