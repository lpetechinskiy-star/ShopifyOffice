import { z } from "zod";
import { TaskError } from "@/server/errors";
import { getSettings } from "@/server/settings";
import { tavilyConfigured, tavilySearch } from "@/server/external/tavily";

/**
 * Web search: Tavily (official API, key in Settings) first, an optional
 * self-hosted SearXNG as the fallback. Public search engines are never
 * scraped directly.
 */
export interface SearchHit {
  url: string;
  title: string;
  snippet: string;
}

const SearxResponse = z.object({
  results: z
    .array(
      z.object({
        url: z.string(),
        title: z.string().default(""),
        content: z.string().optional().default(""),
      }),
    )
    .default([]),
});

export async function searchConfigured(): Promise<boolean> {
  return (await tavilyConfigured()) || (await getSettings("search")).searxngUrl !== null;
}

export interface WebSearchOptions {
  /** only these sites, e.g. ["amazon.com"] */
  domains?: string[];
  maxResults?: number;
  /** called when Tavily failed and SearXNG answered instead */
  onFallback?: (reason: string) => void | Promise<void>;
}

/** Tavily first; on its failure SearXNG (when configured), else the error. */
export async function webSearch(
  query: string,
  signal?: AbortSignal,
  opts: WebSearchOptions = {},
): Promise<SearchHit[]> {
  const s = await getSettings("search");
  const max = opts.maxResults ?? s.maxResults;
  if (await tavilyConfigured()) {
    try {
      const r = await tavilySearch(query, { domains: opts.domains, maxResults: max });
      return r.results
        .filter((x) => /^https?:\/\//.test(x.url))
        .map((x) => ({ url: x.url, title: x.title, snippet: x.content.slice(0, 300) }));
    } catch (err) {
      if (signal?.aborted || !s.searxngUrl) throw err;
      await opts.onFallback?.(err instanceof Error ? err.message : String(err));
    }
  }
  return searxSearch(query, signal, opts.domains, max);
}

async function searxSearch(
  rawQuery: string,
  signal: AbortSignal | undefined,
  domains: string[] | undefined,
  max: number,
): Promise<SearchHit[]> {
  const s = await getSettings("search");
  if (!s.searxngUrl) return [];
  const query = domains?.length ? `${rawQuery} ${domains.map((d) => `site:${d}`).join(" OR ")}` : rawQuery;
  const url = new URL("/search", s.searxngUrl);
  url.searchParams.set("q", query);
  url.searchParams.set("format", "json");
  url.searchParams.set("language", "en-US");
  let res: Response;
  try {
    res = await fetch(url, {
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(15000)])
        : AbortSignal.timeout(15000),
      headers: { Accept: "application/json" },
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new TaskError(
      `SearXNG недоступен: ${err instanceof Error ? err.message : String(err)}`,
      {
        retryable: true,
        code: "SEARCH_UNAVAILABLE",
        hint: "Проверьте, что SearXNG запущен, или очистите адрес в Настройки → Поиск.",
      },
    );
  }
  if (res.status === 403) {
    throw new TaskError("SearXNG отклонил JSON-запрос (HTTP 403)", {
      retryable: false,
      code: "SEARCH_FORMAT",
      hint: "Включите формат json в settings.yml SearXNG (search → formats: [html, json]).",
    });
  }
  if (!res.ok)
    throw new TaskError(`SearXNG вернул HTTP ${res.status}`, {
      retryable: true,
      code: "SEARCH_HTTP",
    });
  const body = SearxResponse.parse(await res.json());
  const seen = new Set<string>();
  return body.results
    .filter((r) => {
      if (seen.has(r.url)) return false;
      seen.add(r.url);
      return /^https?:\/\//.test(r.url);
    })
    .slice(0, max)
    .map((r) => ({
      url: r.url,
      title: r.title,
      snippet: (r.content ?? "").slice(0, 300),
    }));
}

export interface ImageHit {
  imageUrl: string;
  pageUrl: string | null;
  title: string;
}

const SearxImages = z.object({
  results: z
    .array(
      z.object({
        img_src: z.string().optional(),
        url: z.string().optional(),
        title: z.string().default(""),
      }),
    )
    .default([]),
});

/**
 * Pictures of real products published on the web (nothing is generated):
 * Tavily with include_images first, the image category of SearXNG as the
 * fallback. Empty when no search service is configured.
 */
export async function imageSearch(
  query: string,
  signal?: AbortSignal,
  limit = 6,
): Promise<ImageHit[]> {
  if (await tavilyConfigured()) {
    try {
      const r = await tavilySearch(query, { includeImages: true, maxResults: 5 });
      const seen = new Set<string>();
      const hits = r.images
        .filter((i) => /^https?:\/\//.test(i.url) && (seen.has(i.url) ? false : (seen.add(i.url), true)))
        .slice(0, limit)
        .map((i) => ({ imageUrl: i.url, pageUrl: null, title: i.description ?? "" }));
      if (hits.length) return hits;
    } catch (err) {
      if (signal?.aborted) throw err;
      // fall through to SearXNG
    }
  }
  return searxImageSearch(query, signal, limit);
}

async function searxImageSearch(
  query: string,
  signal: AbortSignal | undefined,
  limit: number,
): Promise<ImageHit[]> {
  const s = await getSettings("search");
  if (!s.searxngUrl) return [];
  const url = new URL("/search", s.searxngUrl);
  url.searchParams.set("q", query);
  url.searchParams.set("format", "json");
  url.searchParams.set("categories", "images");
  url.searchParams.set("safesearch", "1");
  let res: Response;
  try {
    res = await fetch(url, {
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(15000)])
        : AbortSignal.timeout(15000),
      headers: { Accept: "application/json" },
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    return [];
  }
  if (!res.ok) return [];
  const body = SearxImages.safeParse(await res.json().catch(() => null));
  if (!body.success) return [];
  const seen = new Set<string>();
  return body.data.results
    .filter(
      (r): r is typeof r & { img_src: string } =>
        !!r.img_src && /^https?:\/\//.test(r.img_src),
    )
    .filter((r) => (seen.has(r.img_src) ? false : (seen.add(r.img_src), true)))
    .slice(0, limit)
    .map((r) => ({
      imageUrl: r.img_src,
      pageUrl: r.url && /^https?:\/\//.test(r.url) ? r.url : null,
      title: r.title,
    }));
}
