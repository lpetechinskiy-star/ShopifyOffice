import { count } from "@/lib/format";
import { db } from "@/lib/db";
import { getSettings } from "@/server/settings";
import { fetchPage, normalizeUrl, type FetchedPage } from "@/server/research/browser";
import { BOT_NAME, getRobots, isAllowed } from "@/server/research/robots";
import { detectAccessBarrier } from "@/server/research/extract";
import { tavilyConfigured, tavilyExtract } from "@/server/external/tavily";
import { pageImageCandidates } from "@/server/images/candidates";
import { webSearch } from "@/server/research/search";
import type { ImageCandidate } from "@/server/images/candidates";

/**
 * Collects evidence for an agent: optional search + robots-aware page
 * fetches. EVERY attempt is stored as a Source row, including blocked and
 * failed ones, so the user can see exactly what was (not) accessible.
 */
export type DataType = "product_page" | "supplier_page" | "competitor_page" | "search_result" | "review" | "csv" | "other";

export interface Evidence {
  /** Short id used in prompts: S1, S2 … */
  ref: string;
  sourceId: string;
  url: string;
  title: string | null;
  status: FetchedPage["status"] | "search_snippet";
  reason?: string;
  /** Structured data (deterministic extraction) */
  price: number | null;
  currency: string | null;
  rating: number | null;
  reviewCount: number | null;
  productName: string | null;
  image: string | null;
  /** Ordered product picture candidates from the page */
  images: ImageCandidate[];
  reviews: string[];
  /** Text excerpt given to the model */
  excerpt: string;
}

export interface CollectOptions {
  taskId: string;
  productId?: string | null;
  queries?: string[];
  urls?: string[];
  dataType: DataType;
  maxPages?: number;
  signal?: AbortSignal;
  log: (message: string, data?: unknown) => Promise<void>;
  startRef?: number;
}

function excerptOf(page: FetchedPage): string {
  const parts: string[] = [];
  if (page.extraction?.metaDescription) parts.push(page.extraction.metaDescription);
  for (const p of page.extraction?.products ?? []) {
    if (p.description) parts.push(p.description);
    if (p.reviews.length) parts.push(`Reviews: ${p.reviews.join(" | ")}`);
  }
  parts.push(page.text.slice(0, 2500));
  return parts.join("\n").slice(0, 3200);
}

export async function collectEvidence(opts: CollectOptions): Promise<Evidence[]> {
  const browser = await getSettings("browser");
  const maxPages = Math.min(opts.maxPages ?? browser.maxPagesPerTask, browser.maxPagesPerTask);
  const evidence: Evidence[] = [];
  let ref = opts.startRef ?? 1;

  const targets: { url: string; title?: string; snippet?: string; method: string }[] = [];
  for (const raw of opts.urls ?? []) {
    const u = normalizeUrl(raw);
    if (u) targets.push({ url: u.href, method: "manual_url" });
    else await opts.log(`Пропущен некорректный URL: ${raw}`);
  }
  for (const q of opts.queries ?? []) {
    const hits = await webSearch(q, opts.signal, {
      onFallback: (reason) => opts.log(`Tavily недоступен (${reason}) — ищу через SearXNG`),
    });
    if (hits.length) await opts.log(`Поиск «${q}»: ${count(hits.length, "результат", "результата", "результатов")}`);
    for (const h of hits) targets.push({ url: h.url, title: h.title, snippet: h.snippet, method: "search" });
  }
  const unique = targets.filter((t, i) => targets.findIndex((x) => x.url === t.url) === i).slice(0, maxPages);

  const viaTavily = await tavilyConfigured();
  for (const target of unique) {
    if (opts.signal?.aborted) break;
    if (!browser.enabled && viaTavily) {
      await opts.log(`Чтение страницы через Tavily: ${target.url}`);
      const read = await readWithTavily(target.url, opts.log);
      const ev = await saveRead(read, target, opts, `S${ref}`);
      if (ev) {
        evidence.push(ev);
        ref++;
      }
      continue;
    }
    if (!browser.enabled) {
      // Browser disabled: keep only the search snippet, clearly marked.
      if (target.snippet) {
        const src = await db.source.create({
          data: {
            url: target.url,
            title: target.title ?? null,
            method: "search",
            status: "ok",
            dataType: "search_result",
            reliability: "unverified",
            excerpt: target.snippet,
            taskId: opts.taskId,
            productId: opts.productId ?? null,
          },
        });
        evidence.push({
          ref: `S${ref++}`, sourceId: src.id, url: target.url, title: target.title ?? null, status: "search_snippet",
          price: null, currency: null, rating: null, reviewCount: null, productName: null, image: null, images: [], reviews: [], excerpt: target.snippet,
        });
      }
      continue;
    }
    await opts.log(`Загрузка страницы: ${target.url}`);
    const page = await fetchPage(target.url, {
      timeoutMs: browser.pageTimeoutSec * 1000,
      perHostDelayMs: browser.perHostDelayMs,
      maxConcurrent: browser.maxConcurrentPages,
      signal: opts.signal,
    });
    if (page.status === "error" && viaTavily) {
      // a technical failure (timeout, crash, network) — not a refusal by the
      // site: Tavily may read the same public page instead
      await opts.log(`Браузер не открыл страницу (${page.reason ?? "ошибка"}), читаю через Tavily`);
      const read = await readWithTavily(target.url, opts.log);
      const ev = await saveRead(read, target, opts, `S${ref}`);
      if (ev) {
        evidence.push(ev);
        ref++;
        continue;
      }
    }
    const product = page.extraction?.products.find((p) => p.offer?.price != null) ?? page.extraction?.products[0] ?? null;
    const offer = product?.offer ?? page.extraction?.metaPrice ?? null;
    const excerpt = page.status === "ok" ? excerptOf(page) : "";
    const src = await db.source.create({
      data: {
        url: page.finalUrl,
        title: page.title,
        method: target.method === "search" ? "search" : "browser",
        status: page.status,
        httpStatus: page.httpStatus,
        dataType: opts.dataType,
        // Machine-readable product data from the page itself is "verified as published";
        // free text is unverified.
        reliability: page.status !== "ok" ? "unknown" : offer?.price != null ? "verified" : "unverified",
        data: page.extraction ? JSON.stringify(page.extraction).slice(0, 50_000) : null,
        excerpt: page.status === "ok" ? excerpt.slice(0, 1500) : (page.reason ?? null),
        taskId: opts.taskId,
        productId: opts.productId ?? null,
      },
    });
    if (page.status !== "ok") {
      await opts.log(`Источник недоступен (${page.status}): ${page.reason ?? ""}`, { url: page.url });
      continue;
    }
    evidence.push({
      ref: `S${ref++}`,
      sourceId: src.id,
      url: page.finalUrl,
      title: page.title,
      status: page.status,
      price: offer?.price ?? null,
      currency: offer?.currency ?? null,
      rating: product?.rating ?? null,
      reviewCount: product?.reviewCount ?? null,
      productName: product?.name ?? null,
      image: product?.image ?? page.extraction?.ogImage ?? null,
      images: page.extraction?.images ?? [],
      reviews: product?.reviews ?? [],
      excerpt,
    });
  }
  return evidence;
}

interface TavilyRead {
  url: string;
  status: "ok" | "robots_disallowed" | "error";
  title: string | null;
  text: string;
  images: string[];
  reason?: string;
}

/**
 * Reads a public page through Tavily extract. robots.txt is checked here as
 * well: a page the site closes to bots is not read by any route.
 */
async function readWithTavily(rawUrl: string, log: CollectOptions["log"]): Promise<TavilyRead> {
  const url = normalizeUrl(rawUrl);
  if (!url) return { url: rawUrl, status: "error", title: null, text: "", images: [], reason: "Некорректный или локальный URL" };
  const robots = await getRobots(url.origin, `${BOT_NAME}/0.2`);
  if (!isAllowed(robots, url.pathname + url.search))
    return { url: url.href, status: "robots_disallowed", title: null, text: "", images: [], reason: robots.reason ?? "robots.txt запрещает автоматический доступ" };
  try {
    const { pages, failed } = await tavilyExtract([url.href]);
    const page = pages[0];
    if (!page) return { url: url.href, status: "error", title: null, text: "", images: [], reason: failed[0]?.error ?? "Tavily не прочитал страницу" };
    const barrier = detectAccessBarrier(page.content, null);
    if (barrier) return { url: url.href, status: "error", title: page.title, text: "", images: [], reason: barrier };
    return { url: page.url || url.href, status: "ok", title: page.title, text: page.content, images: page.images };
  } catch (err) {
    await log(`Tavily не прочитал страницу: ${err instanceof Error ? err.message : String(err)}`);
    return { url: url.href, status: "error", title: null, text: "", images: [], reason: err instanceof Error ? err.message : String(err) };
  }
}

/** Stores a Tavily read as a Source; returns evidence when the page was read. */
async function saveRead(
  read: TavilyRead,
  target: { url: string; title?: string; method: string },
  opts: CollectOptions,
  ref: string,
): Promise<Evidence | null> {
  const excerpt = read.text.slice(0, 3200);
  const images = pageImageCandidates({ pageImages: read.images.map((src) => ({ src, width: 0, height: 0, area: 0, alt: "" })) }, read.url);
  const src = await db.source.create({
    data: {
      url: read.url,
      title: read.title ?? target.title ?? null,
      method: "tavily_extract",
      status: read.status,
      dataType: opts.dataType,
      // text without machine-readable markup: never "verified"
      reliability: read.status === "ok" ? "unverified" : "unknown",
      data: read.status === "ok" ? JSON.stringify({ images }) : null,
      excerpt: read.status === "ok" ? excerpt.slice(0, 1500) : (read.reason ?? null),
      taskId: opts.taskId,
      productId: opts.productId ?? null,
    },
  });
  if (read.status !== "ok") {
    await opts.log(`Источник недоступен (${read.status}): ${read.reason ?? ""}`, { url: read.url });
    return null;
  }
  return {
    ref,
    sourceId: src.id,
    url: read.url,
    title: read.title,
    status: "ok",
    price: null,
    currency: null,
    rating: null,
    reviewCount: null,
    productName: null,
    image: images[0]?.url ?? null,
    images,
    reviews: [],
    excerpt,
  };
}

/** Compact evidence block for prompts. Structured fields are labelled as such. */
export function evidenceForPrompt(evidence: Evidence[], maxChars = 9000): string {
  if (evidence.length === 0) return "ИСТОЧНИКОВ НЕТ. Любые выводы — только гипотезы (kind = hypothesis).";
  const per = Math.max(600, Math.floor(maxChars / evidence.length));
  return evidence
    .map((e) => {
      const structured = [
        e.productName && `product=${e.productName}`,
        e.price !== null && `price=${e.price} ${e.currency ?? ""}`.trim(),
        e.rating !== null && `rating=${e.rating}`,
        e.reviewCount !== null && `reviews=${e.reviewCount}`,
      ]
        .filter(Boolean)
        .join("; ");
      return `[${e.ref}] ${e.title ?? e.url}\nURL: ${e.url}\n${structured ? `STRUCTURED: ${structured}\n` : ""}TEXT: ${e.excerpt.slice(0, per)}`;
    })
    .join("\n\n");
}
