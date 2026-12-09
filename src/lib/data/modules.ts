import "server-only";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { jsonArray, jsonValue } from "@/lib/data/products";

export async function getProfitData() {
  await connection();
  const [products, reports] = await Promise.all([
    db.product.findMany({
      where: { status: { not: "rejected" } },
      orderBy: { researchedAt: "desc" },
      take: 100,
      include: { suppliers: { where: { unitPrice: { not: null } }, orderBy: { unitPrice: "asc" }, take: 1 } },
    }),
    db.report.findMany({ where: { kind: "profit" }, orderBy: { createdAt: "desc" }, take: 20, include: { product: { select: { id: true, name: true } } } }),
  ]);
  return {
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      retailPrice: p.retailPrice,
      costPrice: p.costPrice ?? p.suppliers[0]?.unitPrice ?? null,
      shippingCost: p.suppliers[0]?.shippingCost ?? null,
    })),
    reports: reports.map((r) => ({ id: r.id, title: r.title, summary: r.summary, createdAt: r.createdAt.toISOString(), data: jsonValue(r.data), product: r.product })),
  };
}

export async function getSuppliersData() {
  await connection();
  const suppliers = await db.supplier.findMany({ orderBy: [{ productId: "asc" }, { unitPrice: { sort: "asc", nulls: "last" } }], take: 300, include: { product: { select: { id: true, name: true } } } });
  const sourceIds = suppliers.map((s) => s.sourceId).filter((x): x is string => Boolean(x));
  const sources = sourceIds.length ? await db.source.findMany({ where: { id: { in: sourceIds } }, select: { id: true, url: true, retrievedAt: true, method: true } }) : [];
  const byId = new Map(sources.map((s) => [s.id, s]));
  const products = await db.product.findMany({ where: { status: { not: "rejected" } }, orderBy: { researchedAt: "desc" }, take: 100, select: { id: true, name: true } });
  return {
    products,
    suppliers: suppliers.map((s) => ({
      ...s,
      shippingOptions: jsonArray(s.shippingOptions),
      verifiedFacts: jsonArray(s.verifiedFacts),
      unverifiedFacts: jsonArray(s.unverifiedFacts),
      risks: jsonArray(s.risks),
      source: s.sourceId ? (byId.get(s.sourceId) ?? null) : null,
    })),
  };
}

export async function getReports(kind: "market" | "store") {
  await connection();
  const [reports, products] = await Promise.all([
    db.report.findMany({ where: { kind }, orderBy: { createdAt: "desc" }, take: 30, include: { product: { select: { id: true, name: true } }, task: { select: { id: true } } } }),
    db.product.findMany({ where: { status: { not: "rejected" } }, orderBy: { researchedAt: "desc" }, take: 100, select: { id: true, name: true } }),
  ]);
  return { products, reports: reports.map((r) => ({ id: r.id, title: r.title, summary: r.summary, createdAt: r.createdAt.toISOString(), data: jsonValue(r.data), product: r.product, taskId: r.task?.id ?? null })) };
}

export async function getAdConcepts() {
  await connection();
  const concepts = await db.adConcept.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { product: { select: { id: true, name: true } } } });
  const products = await db.product.findMany({ where: { status: { not: "rejected" } }, orderBy: { researchedAt: "desc" }, take: 100, select: { id: true, name: true } });
  return { products, concepts: concepts.map((c) => ({ ...c, script: jsonArray(c.script), risks: jsonArray(c.risks) })) };
}

/** Products a user can hand to an agent (rejected ones excluded). */
export async function getProductOptions() {
  await connection();
  return db.product.findMany({ where: { status: { not: "rejected" } }, orderBy: { researchedAt: "desc" }, take: 100, select: { id: true, name: true } });
}
