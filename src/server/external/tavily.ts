import { TaskError } from "@/server/errors";
import { getSecret, redact } from "@/server/ai/secrets";
import { cached, recordUsage } from "@/server/external/cache";

/**
 * Tavily web search through the official SDK (@tavily/core). The key lives
 * only on this machine; every answer is cached for 24 hours and every
 * credit is counted, so the same query never costs twice.
 */
export interface WebResult {
  url: string;
  title: string;
  content: string;
  score: number | null;
  publishedDate: string | null;
}

export interface WebSearchAnswer {
  results: WebResult[];
  images: { url: string; description: string | null }[];
}

export interface ExtractedPage {
  url: string;
  title: string | null;
  content: string;
  images: string[];
}

type SdkModule = typeof import("@tavily/core");
let sdk: Promise<SdkModule> | null = null;
const loadSdk = () => (sdk ??= import("@tavily/core"));

/** Throws a readable error when no key is set (never calls the keyless API). */
async function requireKey(): Promise<string> {
  const found = await getSecret("tavily");
  if (!found) {
    throw new TaskError("Не задан API-ключ Tavily", {
      retryable: false,
      code: "TAVILY_NO_KEY",
      hint: "Вставьте ключ в Настройки → Поиск в сети (бесплатный тариф: app.tavily.com).",
    });
  }
  return found.key;
}

export async function tavilyConfigured(): Promise<boolean> {
  return (await getSecret("tavily")) !== null;
}

/** Tavily status codes in plain Russian. */
export function tavilyError(
  status: number | null,
  message: string,
  key?: string,
): TaskError {
  const detail = redact(message, key).slice(0, 2000);
  if (status === 401 || status === 403)
    return new TaskError("Неверный API-ключ Tavily", {
      retryable: false,
      code: "TAVILY_INVALID_KEY",
      hint: "Проверьте ключ в Настройки → Поиск в сети.",
      detail,
    });
  if (status === 432 || status === 433)
    return new TaskError("Исчерпан лимит кредитов Tavily на этот месяц", {
      retryable: false,
      code: "TAVILY_PLAN_LIMIT",
      hint: "Лимит обновится в начале месяца; платный тариф не подключается без вашего решения.",
      detail,
    });
  if (status === 429)
    return new TaskError("Слишком много запросов к Tavily", {
      retryable: true,
      code: "TAVILY_RATE_LIMIT",
      hint: "Задача будет повторена позже.",
      detail,
    });
  if (status !== null && status >= 500)
    return new TaskError("Сервер Tavily временно недоступен", {
      retryable: true,
      code: "TAVILY_SERVER",
      detail,
    });
  if (status === null)
    return new TaskError("Нет связи с Tavily", {
      retryable: true,
      code: "TAVILY_NETWORK",
      detail,
    });
  return new TaskError(`Tavily отклонил запрос (ошибка ${status})`, {
    retryable: false,
    code: "TAVILY_BAD_REQUEST",
    detail,
  });
}

async function call<T>(
  key: string,
  fn: (client: ReturnType<SdkModule["tavily"]>) => Promise<T>,
): Promise<T> {
  const { tavily, TavilyRequestError } = await loadSdk();
  try {
    return await fn(tavily({ apiKey: key, clientName: "88-command-center" }));
  } catch (err) {
    if (err instanceof TavilyRequestError)
      throw tavilyError(err.status, err.message, key);
    if (err instanceof TaskError) throw err;
    throw tavilyError(
      null,
      err instanceof Error ? err.message : String(err),
      key,
    );
  }
}

export interface SearchOptions {
  /** Only these sites (amazon.com, walmart.com, …) */
  domains?: string[];
  maxResults?: number;
  includeImages?: boolean;
  /** advanced costs 2 credits instead of 1 */
  depth?: "basic" | "advanced";
  timeRange?: "day" | "week" | "month" | "year";
}

export async function tavilySearch(
  query: string,
  opts: SearchOptions = {},
): Promise<WebSearchAnswer & { cached: boolean; fetchedAt: Date }> {
  const key = await requireKey();
  const params = {
    query,
    domains: [...(opts.domains ?? [])].sort(),
    maxResults: opts.maxResults ?? 5,
    images: !!opts.includeImages,
    depth: opts.depth ?? "basic",
    timeRange: opts.timeRange ?? null,
  };
  const r = await cached("tavily", "search", params, async () => {
    const res = await call(key, (c) =>
      c.search(query, {
        searchDepth: params.depth,
        maxResults: params.maxResults,
        includeImages: params.images,
        ...(params.domains.length ? { includeDomains: params.domains } : {}),
        ...(params.timeRange ? { timeRange: params.timeRange } : {}),
        includeUsage: true,
        timeout: 30,
      }),
    );
    await recordUsage("tavily", {
      credits: res.usage?.credits ?? (params.depth === "advanced" ? 2 : 1),
      requests: 1,
    });
    const answer: WebSearchAnswer = {
      results: res.results.map((x) => ({
        url: x.url,
        title: x.title ?? "",
        content: (x.content ?? "").slice(0, 4000),
        score: typeof x.score === "number" ? x.score : null,
        publishedDate: x.publishedDate || null,
      })),
      images: (res.images ?? []).map((i) =>
        typeof i === "string"
          ? { url: i, description: null }
          : { url: i.url, description: i.description ?? null },
      ),
    };
    return answer;
  });
  return { ...r.value, cached: r.cached, fetchedAt: r.fetchedAt };
}

/** Reads pages through Tavily (1 credit per 5 pages); each URL is cached on its own. */
export async function tavilyExtract(
  urls: string[],
): Promise<{
  pages: ExtractedPage[];
  failed: { url: string; error: string }[];
}> {
  const key = await requireKey();
  const pages: ExtractedPage[] = [];
  const failed: { url: string; error: string }[] = [];
  for (const url of urls) {
    try {
      const r = await cached("tavily", "extract", { url }, async () => {
        const res = await call(key, (c) =>
          c.extract([url], {
            includeImages: true,
            format: "text",
            includeUsage: true,
            timeout: 30,
          }),
        );
        await recordUsage("tavily", {
          credits: res.usage?.credits ?? 1,
          requests: 1,
        });
        const page = res.results[0];
        if (!page)
          throw new Error(
            res.failedResults[0]?.error ?? "страница не прочитана",
          );
        return {
          url: page.url,
          title: page.title,
          content: page.rawContent.slice(0, 20_000),
          images: page.images ?? [],
        } satisfies ExtractedPage;
      });
      pages.push(r.value);
    } catch (err) {
      if (
        err instanceof TaskError &&
        !err.retryable &&
        err.code !== "TAVILY_BAD_REQUEST"
      )
        throw err;
      failed.push({
        url,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  return { pages, failed };
}

export interface TavilyAccount {
  keyUsage: number | null;
  keyLimit: number | null;
  plan: string | null;
  planUsage: number | null;
  planLimit: number | null;
}

const num = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

/** Account usage as Tavily reports it (free: costs no credits). */
export async function tavilyAccount(): Promise<TavilyAccount> {
  const key = await requireKey();
  const { createTransport, TavilyRequestError } = await loadSdk();
  try {
    const body = (await createTransport({
      apiKey: key,
      clientName: "88-command-center",
    }).get("usage", { timeoutSeconds: 15 })) as {
      key?: Record<string, unknown>;
      account?: Record<string, unknown>;
    };
    return {
      keyUsage: num(body.key?.usage),
      keyLimit: num(body.key?.limit),
      plan:
        typeof body.account?.current_plan === "string"
          ? body.account.current_plan
          : null,
      planUsage: num(body.account?.plan_usage),
      planLimit: num(body.account?.plan_limit),
    };
  } catch (err) {
    if (err instanceof TavilyRequestError)
      throw tavilyError(err.status, err.message, key);
    throw tavilyError(
      null,
      err instanceof Error ? err.message : String(err),
      key,
    );
  }
}
