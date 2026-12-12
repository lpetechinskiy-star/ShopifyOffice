import { createHash } from "node:crypto";
import { db } from "@/lib/db";

/**
 * Paid or rate-limited APIs (Tavily, CJ) are asked each question at most
 * once a day: answers are kept for 24 hours under a key built from the
 * normalised request. Spending is counted per service and month.
 */
export const DAY_MS = 24 * 60 * 60 * 1000;

export type ExternalService = "tavily" | "cj";

/** Stable key: the same request with different spacing or case is the same. */
export function cacheKey(
  service: ExternalService,
  op: string,
  params: unknown,
): string {
  const normalised = JSON.stringify(params, (_k, v: unknown) =>
    typeof v === "string" ? v.trim().replace(/\s+/g, " ").toLowerCase() : v,
  );
  return `${service}:${op}:${createHash("sha1").update(normalised).digest("hex")}`;
}

export function monthOf(date = new Date()): string {
  return date.toISOString().slice(0, 7);
}

export async function recordUsage(
  service: ExternalService,
  usage: { credits?: number; requests?: number; cached?: number },
): Promise<void> {
  const month = monthOf();
  await db.apiUsage
    .upsert({
      where: { service_month: { service, month } },
      create: {
        service,
        month,
        credits: usage.credits ?? 0,
        requests: usage.requests ?? 0,
        cached: usage.cached ?? 0,
      },
      update: {
        credits: { increment: usage.credits ?? 0 },
        requests: { increment: usage.requests ?? 0 },
        cached: { increment: usage.cached ?? 0 },
      },
    })
    .catch(() => undefined);
}

export async function monthUsage(service: ExternalService, month = monthOf()) {
  const row = await db.apiUsage.findUnique({
    where: { service_month: { service, month } },
  });
  return {
    month,
    credits: row?.credits ?? 0,
    requests: row?.requests ?? 0,
    cached: row?.cached ?? 0,
  };
}

/**
 * Returns the cached answer when it is younger than `ttlMs`, otherwise calls
 * `fn`, stores its value and returns it. Errors are never cached.
 */
export async function cached<T>(
  service: ExternalService,
  op: string,
  params: unknown,
  fn: () => Promise<T>,
  ttlMs = DAY_MS,
): Promise<{ value: T; cached: boolean; fetchedAt: Date }> {
  const key = cacheKey(service, op, params);
  const hit = await db.apiCache
    .findUnique({ where: { key } })
    .catch(() => null);
  if (hit && hit.expiresAt.getTime() > Date.now()) {
    await recordUsage(service, { cached: 1 });
    return {
      value: JSON.parse(hit.value) as T,
      cached: true,
      fetchedAt: hit.createdAt,
    };
  }
  const value = await fn();
  const now = new Date();
  const data = {
    service,
    value: JSON.stringify(value),
    createdAt: now,
    expiresAt: new Date(now.getTime() + ttlMs),
  };
  await db.apiCache
    .upsert({ where: { key }, create: { key, ...data }, update: data })
    .catch(() => undefined);
  return { value, cached: false, fetchedAt: now };
}

/** Drops expired answers (called now and then by the worker). */
export async function pruneCache(): Promise<number> {
  const r = await db.apiCache.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });
  return r.count;
}
