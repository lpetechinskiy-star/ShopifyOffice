import { db } from "@/lib/db";
import { tavilyConfigured, tavilySearch } from "@/server/external/tavily";

/**
 * Prices from real listings. A number is kept only when the source text
 * shows it next to a dollar sign; otherwise the price stays «нет данных».
 * Every price is stored with its platform, link and the date it was read.
 */
export const MARKETPLACES = [
  "amazon.com",
  "walmart.com",
  "etsy.com",
  "tiktok.com",
];
export const SUPPLIER_SITES = ["aliexpress.com", "alibaba.com"];

const PLATFORM_BY_HOST: [RegExp, string][] = [
  [/(^|\.)amazon\./, "Amazon"],
  [/(^|\.)walmart\./, "Walmart"],
  [/(^|\.)etsy\./, "Etsy"],
  [/(^|\.)tiktok\./, "TikTok Shop"],
  [/(^|\.)aliexpress\./, "AliExpress"],
  [/(^|\.)alibaba\./, "Alibaba"],
  [/(^|\.)cjdropshipping\./, "CJ"],
];

export function platformOf(url: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return (
      PLATFORM_BY_HOST.find(([re]) => re.test(host))?.[1] ??
      host.replace(/^www\./, "")
    );
  } catch {
    return "источник";
  }
}

/**
 * The first plausible US-dollar price in a text («$12.99», «US $3.40»,
 * «USD 7.5»). Discounts («save $5», «$5 off»), shipping lines and coupons
 * are skipped. Returns null when the text shows no price.
 */
export function priceFromText(text: string): number | null {
  const re = /(?:US\s?\$|USD\s?|\$)\s?(\d{1,5}(?:,\d{3})*(?:\.\d{1,2})?)/gi;
  for (const m of text.matchAll(re)) {
    const before = text
      .slice(Math.max(0, (m.index ?? 0) - 24), m.index)
      .toLowerCase();
    const after = text
      .slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 16)
      .toLowerCase();
    if (
      /(save|off|coupon|discount|shipping|delivery|over|orders? above|скидк)\W*$/.test(
        before,
      )
    )
      continue;
    if (/^\s*(off|shipping|coupon|discount|\+ shipping)/.test(after)) continue;
    const n = Number(m[1].replace(/,/g, ""));
    if (Number.isFinite(n) && n >= 0.5 && n <= 20_000)
      return Math.round(n * 100) / 100;
  }
  return null;
}

export interface CompetitorPrice {
  amount: number;
  platform: string;
  title: string;
  url: string;
  retrievedAt: Date;
  sourceId: string;
}

/**
 * Competitor listings on Amazon, Walmart, TikTok Shop and Etsy through
 * Tavily. The product's previous competitor prices are replaced.
 */
export async function collectCompetitorPrices(
  product: { id: string; name: string },
  query: string,
  opts: { taskId: string; log: (m: string) => Promise<void> },
): Promise<CompetitorPrice[]> {
  if (!(await tavilyConfigured())) {
    await opts.log(
      "Цены конкурентов не собраны: нет ключа Tavily (Настройки → Поиск в сети)",
    );
    return [];
  }
  const r = await tavilySearch(`${query} price`, {
    domains: MARKETPLACES,
    maxResults: 8,
  });
  const found: CompetitorPrice[] = [];
  for (const hit of r.results) {
    const amount = priceFromText(`${hit.title}\n${hit.content}`);
    const platform = platformOf(hit.url);
    const source = await db.source.create({
      data: {
        url: hit.url,
        title: hit.title,
        method: "search",
        status: "ok",
        dataType: "competitor_page",
        reliability: "unverified",
        excerpt: hit.content.slice(0, 1500),
        retrievedAt: r.fetchedAt,
        taskId: opts.taskId,
        productId: product.id,
      },
    });
    if (amount === null) continue;
    found.push({
      amount,
      platform,
      title: hit.title,
      url: hit.url,
      retrievedAt: r.fetchedAt,
      sourceId: source.id,
    });
    await db.pricePoint.create({
      data: {
        productId: product.id,
        kind: "competitor",
        amount,
        platform,
        label: hit.title.slice(0, 200),
        url: hit.url,
        basis: "search_snippet",
        sourceId: source.id,
        taskId: opts.taskId,
        retrievedAt: r.fetchedAt,
      },
    });
  }
  if (found.length) {
    // Retail price = the median competitor listing: a real price with its own link and date.
    const sorted = [...found].sort((a, b) => a.amount - b.amount);
    const median = sorted[Math.floor((sorted.length - 1) / 2)];
    await db.product.update({
      where: { id: product.id },
      data: { retailPrice: median.amount, retailSourceId: median.sourceId },
    });
  }
  // keep only this run's prices for the product
  await db.pricePoint.deleteMany({
    where: {
      productId: product.id,
      kind: "competitor",
      OR: [{ taskId: { not: opts.taskId } }, { taskId: null }],
    },
  });
  await opts.log(
    found.length
      ? `Цены конкурентов: ${found.map((f) => `$${f.amount} · ${f.platform}`).join(", ")}${r.cached ? " (из кеша)" : ""}`
      : "Цены конкурентов: в найденных объявлениях цен нет — «нет данных»",
  );
  return found;
}
