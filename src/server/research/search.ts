import { z } from "zod";
import { TaskError } from "@/server/errors";
import { getSettings } from "@/server/settings";

/**
 * Web search through an optional self-hosted SearXNG instance (free, local,
 * no API keys). Public search engines are not scraped directly.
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
  return (await getSettings("search")).searxngUrl !== null;
}

export async function webSearch(
  query: string,
  signal?: AbortSignal,
): Promise<SearchHit[]> {
  const s = await getSettings("search");
  if (!s.searxngUrl) return [];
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
    .slice(0, s.maxResults)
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
 * Pictures of real products found by the image category of SearXNG
 * (photos published on the web; nothing is generated). Empty when no
 * search service is configured.
 */
export async function imageSearch(
  query: string,
  signal?: AbortSignal,
  limit = 6,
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
