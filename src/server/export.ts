import { db } from "@/lib/db";
import { toCsv } from "@/lib/csv";

export const EXPORT_TYPES = ["tasks", "products", "suppliers", "reports", "sources", "approvals"] as const;
export type ExportType = (typeof EXPORT_TYPES)[number];
export const REPORT_KINDS = ["market", "profit", "store", "workflow"] as const;

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
const parse = (s: string | null): unknown => {
  if (s === null) return null;
  try {
    return JSON.parse(s);
  } catch {
    return s;
  }
};
const LIMIT = 5000;

/**
 * Rows for an export. JSON keeps nested data (parsed), CSV flattens it to
 * strings. Every row is straight from SQLite — exports never add values.
 */
export async function exportRows(type: ExportType, opts: { kind?: string } = {}): Promise<Record<string, unknown>[]> {
  switch (type) {
    case "tasks": {
      const rows = await db.task.findMany({ orderBy: { createdAt: "desc" }, take: LIMIT });
      return rows.map((t) => ({
        id: t.id,
        title: t.title,
        kind: t.kind,
        agentId: t.agentId,
        parentId: t.parentId,
        status: t.status,
        priority: t.priority,
        progress: t.progress,
        attempts: t.attempts,
        maxAttempts: t.maxAttempts,
        error: t.error,
        createdAt: iso(t.createdAt),
        startedAt: iso(t.startedAt),
        completedAt: iso(t.completedAt),
        durationMs: t.startedAt && t.completedAt ? t.completedAt.getTime() - t.startedAt.getTime() : null,
        input: parse(t.input),
        result: parse(t.result),
      }));
    }
    case "products": {
      const rows = await db.product.findMany({ orderBy: { createdAt: "desc" }, take: LIMIT });
      return rows.map((p) => ({
        id: p.id,
        name: p.name,
        status: p.status,
        category: p.category,
        problem: p.problem,
        audience: p.audience,
        score: p.score,
        scoreRationale: p.scoreRationale,
        retailPrice: p.retailPrice,
        costPrice: p.costPrice,
        currency: p.currency,
        demand: p.demand,
        demandBasis: p.demandBasis,
        competition: p.competition,
        competitionBasis: p.competitionBasis,
        advantages: parse(p.advantages),
        risks: parse(p.risks),
        competitors: parse(p.competitors),
        createdAt: iso(p.createdAt),
      }));
    }
    case "suppliers": {
      const rows = await db.supplier.findMany({ orderBy: { createdAt: "desc" }, take: LIMIT, include: { product: { select: { name: true } } } });
      return rows.map((s) => ({
        id: s.id,
        name: s.name,
        url: s.url,
        product: s.product?.name ?? null,
        unitPrice: s.unitPrice,
        shippingCost: s.shippingCost,
        currency: s.currency,
        shippingDaysMin: s.shippingDaysMin,
        shippingDaysMax: s.shippingDaysMax,
        moq: s.moq,
        reliability: s.reliability,
        verification: s.verification,
        method: s.method,
        verifiedFacts: parse(s.verifiedFacts),
        unverifiedFacts: parse(s.unverifiedFacts),
        risks: parse(s.risks),
        createdAt: iso(s.createdAt),
      }));
    }
    case "reports": {
      const kind = opts.kind && (REPORT_KINDS as readonly string[]).includes(opts.kind) ? opts.kind : undefined;
      const rows = await db.report.findMany({ where: kind ? { kind } : {}, orderBy: { createdAt: "desc" }, take: LIMIT, include: { product: { select: { name: true } } } });
      return rows.map((r) => ({ id: r.id, kind: r.kind, title: r.title, summary: r.summary, product: r.product?.name ?? null, taskId: r.taskId, createdAt: iso(r.createdAt), data: parse(r.data) }));
    }
    case "sources": {
      const rows = await db.source.findMany({ orderBy: { retrievedAt: "desc" }, take: LIMIT });
      return rows.map((s) => ({ id: s.id, url: s.url, title: s.title, method: s.method, status: s.status, reliability: s.reliability, dataType: s.dataType, retrievedAt: iso(s.retrievedAt), taskId: s.taskId }));
    }
    case "approvals": {
      const rows = await db.approval.findMany({ orderBy: { createdAt: "desc" }, take: LIMIT });
      return rows.map((a) => ({ id: a.id, agentId: a.agentId, actionType: a.actionType, title: a.title, status: a.status, reason: a.reason, consequences: a.consequences, outcome: a.outcome, createdAt: iso(a.createdAt), decidedAt: iso(a.decidedAt), payload: parse(a.payload) }));
    }
  }
}

export function rowsToCsv(rows: Record<string, unknown>[]): string {
  return toCsv(rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v !== null && typeof v === "object" ? JSON.stringify(v) : v]))));
}
