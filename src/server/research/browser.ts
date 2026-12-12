import type { Browser, BrowserContext } from "playwright";
import { TaskError } from "@/server/errors";
import { BOT_NAME, getRobots, isAllowed } from "@/server/research/robots";
import { detectAccessBarrier, extractFromHtml, type PageExtraction } from "@/server/research/extract";
import { pageImageCandidates, type PageImage } from "@/server/images/candidates";

/**
 * Background browser for public pages.
 * - One shared headless Chromium per worker process, never a visible window,
 *   never the user's own Chrome profile.
 * - Each fetch uses its own isolated BrowserContext, closed afterwards.
 * - A semaphore limits concurrent pages (default 2), a per-host delay keeps
 *   load low, robots.txt is always respected, CAPTCHAs/logins are reported
 *   instead of bypassed. The user agent honestly identifies the bot.
 */

export interface FetchOptions {
  timeoutMs: number;
  perHostDelayMs: number;
  maxConcurrent: number;
  signal?: AbortSignal;
}

export type FetchStatus = "ok" | "blocked" | "robots_disallowed" | "error";

export interface FetchedPage {
  url: string;
  finalUrl: string;
  status: FetchStatus;
  httpStatus: number | null;
  title: string | null;
  text: string;
  extraction: PageExtraction | null;
  reason?: string;
}

let browserPromise: Promise<Browser> | null = null;
let idleTimer: ReturnType<typeof setTimeout> | null = null;
let active = 0;
const waiters: (() => void)[] = [];
const lastHit = new Map<string, number>();
const openContexts = new Set<BrowserContext>();

function userAgent(base: string): string {
  return `${base} ${BOT_NAME}/0.2 (local research assistant; respects robots.txt)`;
}

async function getBrowser(): Promise<Browser> {
  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
  browserPromise ??= (async () => {
    const { chromium } = await import("playwright");
    try {
      return await chromium.launch({
        headless: true,
        executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined,
        args: ["--disable-dev-shm-usage"],
      });
    } catch (err) {
      browserPromise = null;
      throw new TaskError(`Не удалось запустить Chromium: ${err instanceof Error ? err.message.split("\n")[0] : String(err)}`, {
        retryable: false,
        code: "BROWSER_MISSING",
        hint: "Установите браузер для Playwright: npx playwright install chromium",
      });
    }
  })();
  return browserPromise;
}

function scheduleIdleClose() {
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = setTimeout(() => void closeBrowser(), 60_000);
}

export async function closeBrowser(): Promise<void> {
  if (idleTimer) clearTimeout(idleTimer);
  idleTimer = null;
  for (const ctx of openContexts) await ctx.close().catch(() => undefined);
  openContexts.clear();
  const p = browserPromise;
  browserPromise = null;
  if (p) await (await p.catch(() => null))?.close().catch(() => undefined);
}

export function browserStats() {
  return { activePages: active, waiting: waiters.length, launched: browserPromise !== null };
}

async function acquire(max: number, signal?: AbortSignal) {
  while (active >= max) {
    if (signal?.aborted) throw signal.reason ?? new Error("aborted");
    await new Promise<void>((resolve) => waiters.push(resolve));
  }
  active++;
}

function release() {
  active = Math.max(0, active - 1);
  waiters.shift()?.();
  if (active === 0) scheduleIdleClose();
}

/** Waits so that one host gets at most one request per delayMs. */
export async function politeDelay(host: string, delayMs: number, signal?: AbortSignal) {
  const wait = (lastHit.get(host) ?? 0) + delayMs - Date.now();
  lastHit.set(host, Math.max(Date.now(), (lastHit.get(host) ?? 0) + delayMs));
  if (wait > 0) {
    await new Promise<void>((resolve, reject) => {
      const t = setTimeout(resolve, wait);
      signal?.addEventListener("abort", () => {
        clearTimeout(t);
        reject(signal.reason ?? new Error("aborted"));
      });
    });
  }
}

export function normalizeUrl(raw: string): URL | null {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    // Never touch local network addresses from agent input.
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0|\[?::1\]?)/i.test(url.hostname)) return null;
    url.hash = "";
    return url;
  } catch {
    return null;
  }
}

export async function fetchPage(rawUrl: string, opts: FetchOptions): Promise<FetchedPage> {
  const url = normalizeUrl(rawUrl);
  if (!url) {
    return { url: rawUrl, finalUrl: rawUrl, status: "error", httpStatus: null, title: null, text: "", extraction: null, reason: "Некорректный или локальный URL" };
  }
  const base = `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome Safari/537.36`;
  const ua = userAgent(base);
  const robots = await getRobots(url.origin, ua);
  if (!isAllowed(robots, url.pathname + url.search)) {
    return {
      url: url.href,
      finalUrl: url.href,
      status: "robots_disallowed",
      httpStatus: null,
      title: null,
      text: "",
      extraction: null,
      reason: robots.reason ?? "robots.txt запрещает автоматический доступ к этой странице",
    };
  }
  const delay = Math.max(opts.perHostDelayMs, (robots.crawlDelaySec ?? 0) * 1000);
  await politeDelay(url.host, delay, opts.signal);
  await acquire(opts.maxConcurrent, opts.signal);
  let context: BrowserContext | null = null;
  try {
    const browser = await getBrowser();
    context = await browser.newContext({ userAgent: ua, locale: "en-US", javaScriptEnabled: true });
    openContexts.add(context);
    // Save CPU/bandwidth: skip images, media and fonts.
    await context.route("**/*", (route) => {
      const type = route.request().resourceType();
      return ["image", "media", "font"].includes(type) ? route.abort() : route.continue();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(opts.timeoutMs);
    const onAbort = () => void context?.close().catch(() => undefined);
    opts.signal?.addEventListener("abort", onAbort, { once: true });
    const response = await page.goto(url.href, { waitUntil: "domcontentloaded", timeout: opts.timeoutMs });
    await page.waitForLoadState("networkidle", { timeout: Math.min(5000, opts.timeoutMs) }).catch(() => undefined);
    const httpStatus = response?.status() ?? null;
    const html = await page.content();
    const text = (await page.evaluate(() => document.body?.innerText ?? "").catch(() => "")).replace(/\s+\n/g, "\n").slice(0, 15_000);
    opts.signal?.removeEventListener("abort", onAbort);
    const barrier = detectAccessBarrier(text, httpStatus);
    if (barrier) {
      return { url: url.href, finalUrl: page.url(), status: "blocked", httpStatus, title: await page.title().catch(() => null), text: "", extraction: null, reason: barrier };
    }
    if (httpStatus !== null && httpStatus >= 400) {
      return { url: url.href, finalUrl: page.url(), status: "error", httpStatus, title: null, text: "", extraction: null, reason: `HTTP ${httpStatus}` };
    }
    const extraction = extractFromHtml(html);
    const pageImages = ((await page.evaluate(COLLECT_PAGE_IMAGES).catch(() => [])) as PageImage[]);
    extraction.images = pageImageCandidates(
      {
        ogImage: extraction.ogImage,
        twitterImage: extraction.twitterImage,
        productImages: extraction.products.map((p) => p.image),
        pageImages,
      },
      page.url(),
    );
    return { url: url.href, finalUrl: page.url(), status: "ok", httpStatus, title: extraction.title ?? (await page.title().catch(() => null)), text, extraction };
  } catch (err) {
    if (opts.signal?.aborted) throw opts.signal.reason ?? err;
    if (err instanceof TaskError) throw err;
    const message = err instanceof Error ? err.message.split("\n")[0] : String(err);
    return { url: url.href, finalUrl: url.href, status: "error", httpStatus: null, title: null, text: "", extraction: null, reason: message.slice(0, 300) };
  } finally {
    if (context) {
      openContexts.delete(context);
      await context.close().catch(() => undefined);
    }
    release();
  }
}

/** Is a Playwright Chromium binary available? (no browser is launched) */
export async function browserInstalled(): Promise<{ ok: boolean; path: string | null; error?: string }> {
  try {
    const { chromium } = await import("playwright");
    const path = process.env.PLAYWRIGHT_CHROMIUM_PATH || chromium.executablePath();
    const fs = await import("node:fs");
    return fs.existsSync(path) ? { ok: true, path } : { ok: false, path, error: "Chromium не установлен" };
  } catch (err) {
    return { ok: false, path: null, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Runs in the page: every <img> with its declared size. Pictures are not
 * downloaded while browsing, so sizes come from attributes, srcset and layout.
 * Kept as plain source so no bundler helper leaks into the page.
 */
export const COLLECT_PAGE_IMAGES = `Array.from(document.images).slice(0, 300).map(function (img) {
  var srcset = img.getAttribute("srcset") || img.getAttribute("data-srcset") || "";
  var best = "", bestW = 0;
  srcset.split(",").forEach(function (part) {
    var bits = part.trim().split(/\\s+/);
    var w = bits[1] && /w$/.test(bits[1]) ? parseInt(bits[1], 10) : 0;
    if (bits[0] && w >= bestW) { best = bits[0]; bestW = w; }
  });
  var r = img.getBoundingClientRect();
  return {
    src: best || img.getAttribute("data-src") || img.getAttribute("src") || "",
    width: Math.max(Number(img.getAttribute("width")) || 0, bestW),
    height: Number(img.getAttribute("height")) || 0,
    area: Math.round(r.width * r.height),
    alt: img.alt || ""
  };
}).filter(function (i) { return i.src; })`;
