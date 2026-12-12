import { db } from "@/lib/db";
import { getSettings } from "@/server/settings";
import { fetchPage } from "@/server/research/browser";
import { imageSearch } from "@/server/research/search";
import { tavilyConfigured } from "@/server/external/tavily";
import type { PageExtraction } from "@/server/research/extract";
import type { LlmProvider } from "@/server/ai/provider";
import { isAbortError } from "@/server/errors";
import {
  pageImageCandidates,
  type ImageCandidate,
} from "@/server/images/candidates";
import { attachCandidates } from "@/server/images/store";

/**
 * Finds pictures for one product: first the pages agents already opened
 * (product and supplier pages), then — only if none fit — an image search
 * by the product's English name. Pictures are never generated.
 */
export interface FindOptions {
  signal?: AbortSignal;
  log?: (message: string) => Promise<void>;
  /** Used only to translate a Russian name for the image search */
  llm?: LlmProvider;
  /** Re-open up to this many source pages that were saved without candidates */
  refetchPages?: number;
  /** Test seam: replaces the polite HTTP download */
  fetchBytes?: (url: string, signal?: AbortSignal) => Promise<Buffer>;
}

function fromExtraction(
  data: string | null,
  pageUrl: string,
): ImageCandidate[] {
  if (!data) return [];
  try {
    const ex = JSON.parse(data) as Partial<PageExtraction>;
    if (ex.images?.length) return ex.images;
    return pageImageCandidates(
      {
        ogImage: ex.ogImage,
        twitterImage: ex.twitterImage,
        productImages: (ex.products ?? []).map((p) => p.image),
      },
      pageUrl,
    );
  } catch {
    return [];
  }
}

const CYRILLIC = /[а-яё]/i;

export async function englishName(
  product: { id: string; name: string; nameEn: string | null },
  llm?: LlmProvider,
  signal?: AbortSignal,
): Promise<string> {
  if (product.nameEn) return product.nameEn;
  if (!CYRILLIC.test(product.name)) return product.name;
  if (!llm) return product.name;
  try {
    const text = await llm.generateText({
      system:
        "Translate a product name to English for an image search. Reply with the English name only, no quotes, max 8 words.",
      prompt: product.name,
      temperature: 0,
      signal,
    });
    const en = text.split("\n")[0].replace(/["«»]/g, "").trim().slice(0, 120);
    if (!en || CYRILLIC.test(en)) return product.name;
    await db.product.update({
      where: { id: product.id },
      data: { nameEn: en },
    });
    return en;
  } catch (err) {
    if (signal?.aborted || isAbortError(err)) throw err;
    return product.name;
  }
}

export async function findProductImages(
  productId: string,
  opts: FindOptions = {},
): Promise<{ added: number; total: number; searched: boolean }> {
  const log = opts.log ?? (async () => undefined);
  const product = await db.product.findUniqueOrThrow({
    where: { id: productId },
    select: { id: true, name: true, nameEn: true },
  });
  const sources = await db.source.findMany({
    where: {
      productId,
      status: "ok",
      dataType: {
        in: [
          "product_page",
          "supplier_page",
          "competitor_page",
          "review",
          "other",
        ],
      },
    },
    orderBy: [{ dataType: "asc" }, { retrievedAt: "desc" }],
    select: { id: true, url: true, data: true },
  });
  let added = 0;
  const fromPages = sources.flatMap((s) => fromExtraction(s.data, s.url));
  if (fromPages.length)
    added += await attachCandidates(productId, fromPages, {
      signal: opts.signal,
      log,
      fetchBytes: opts.fetchBytes,
    });

  // Pages saved before candidates were collected: open a few again.
  const total = () => db.productImage.count({ where: { productId } });
  if ((await total()) === 0 && (opts.refetchPages ?? 2) > 0) {
    const browser = await getSettings("browser");
    const stale = sources
      .filter((s) => !s.data?.includes('"images"'))
      .slice(0, opts.refetchPages ?? 2);
    for (const s of browser.enabled ? stale : []) {
      if (opts.signal?.aborted) break;
      await log(`Открываю страницу ещё раз ради картинки: ${s.url}`);
      const page = await fetchPage(s.url, {
        timeoutMs: browser.pageTimeoutSec * 1000,
        perHostDelayMs: browser.perHostDelayMs,
        maxConcurrent: browser.maxConcurrentPages,
        signal: opts.signal,
      });
      if (page.status !== "ok" || !page.extraction) continue;
      await db.source.update({
        where: { id: s.id },
        data: { data: JSON.stringify(page.extraction).slice(0, 50_000) },
      });
      added += await attachCandidates(productId, page.extraction.images ?? [], {
        signal: opts.signal,
        log,
        fetchBytes: opts.fetchBytes,
      });
      if ((await total()) > 0) break;
    }
  }

  let searched = false;
  if ((await total()) === 0) {
    const query = await englishName(product, opts.llm, opts.signal);
    const hits = await imageSearch(`${query} product`, opts.signal);
    searched = true;
    if (hits.length === 0) {
      const configured = (await tavilyConfigured()) || (await getSettings("search")).searxngUrl !== null;
      await log(
        `Картинок для «${product.name}» не найдено: на страницах их нет, а поиск картинок ${configured ? "ничего не вернул" : "не настроен (нет ключа Tavily и SearXNG)"}`,
      );
    } else {
      added += await attachCandidates(
        productId,
        hits.map((h) => ({
          url: h.imageUrl,
          pageUrl: h.pageUrl,
          origin: "image_search" as const,
        })),
        { signal: opts.signal, log, want: 3, fetchBytes: opts.fetchBytes },
      );
    }
  }
  return { added, total: await total(), searched };
}
