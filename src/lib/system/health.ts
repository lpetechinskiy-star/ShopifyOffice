import { count } from "@/lib/format";
import fs from "node:fs";
import { db, ensureDbReady } from "@/lib/db";
import { getDatabaseFilePath, getEnv } from "@/lib/env";
import {
  deriveOverall,
  type ComponentHealth,
  type SystemHealth,
} from "@/lib/domain/health";
import { z } from "zod";

/** The worker writes a heartbeat every few seconds. */
export const WORKER_HEARTBEAT_STALE_MS = 15_000;
const OLLAMA_TIMEOUT_MS = 1_500;
const OLLAMA_CACHE_MS = 3_000;

export async function checkDatabase(): Promise<ComponentHealth> {
  const file = getDatabaseFilePath();
  try {
    await ensureDbReady();
    await db.$queryRawUnsafe("SELECT 1");
    // Verify the schema is applied, not just that the file opens.
    const tables = await db.$queryRawUnsafe<{ name: string }[]>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('Agent', 'Task', 'Approval')",
    );
    if (tables.length < 3) throw new Error("нет таблиц: схема не применена");
    const size = fs.existsSync(file) ? fs.statSync(file).size : 0;
    return {
      id: "database",
      label: "SQLite",
      state: "ok",
      summary: "Подключена",
      details: { file, sizeKb: Math.round(size / 1024) },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const missingTables = /no such table/i.test(message);
    return {
      id: "database",
      label: "SQLite",
      state: "error",
      summary: missingTables ? "Схема не применена" : "Ошибка подключения",
      hint: missingTables
        ? "Выполните: npm run db:migrate"
        : "Проверьте путь DATABASE_URL и права на папку data/.",
      details: { file, error: message.slice(0, 300) },
    };
  }
}

const OllamaVersionSchema = z.object({ version: z.string() });
const OllamaTagsSchema = z.object({
  models: z
    .array(z.object({ name: z.string(), size: z.number().optional() }))
    .default([]),
});

let ollamaCache: { at: number; value: ComponentHealth } | null = null;

export async function checkOllama(): Promise<ComponentHealth> {
  if (ollamaCache && Date.now() - ollamaCache.at < OLLAMA_CACHE_MS)
    return ollamaCache.value;
  const base = getEnv().OLLAMA_URL.replace(/\/$/, "");
  let value: ComponentHealth;
  try {
    const versionRes = await fetch(`${base}/api/version`, {
      signal: AbortSignal.timeout(OLLAMA_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!versionRes.ok) throw new Error(`HTTP ${versionRes.status}`);
    const { version } = OllamaVersionSchema.parse(await versionRes.json());

    const tagsRes = await fetch(`${base}/api/tags`, {
      signal: AbortSignal.timeout(OLLAMA_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!tagsRes.ok) throw new Error(`HTTP ${tagsRes.status} на /api/tags`);
    const { models } = OllamaTagsSchema.parse(await tagsRes.json());
    const names = models.map((m) => m.name);

    value =
      names.length > 0
        ? {
            id: "ollama",
            label: "Ollama",
            state: "ok",
            summary: `v${version} · моделей: ${names.length}`,
            details: { url: base, version, models: names },
          }
        : {
            id: "ollama",
            label: "Ollama",
            state: "warning",
            summary: `v${version} · нет моделей`,
            hint: "Загрузите модель, например: ollama pull qwen2.5:7b",
            details: { url: base, version, models: [] },
          };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    value = {
      id: "ollama",
      label: "Ollama",
      state: "offline",
      summary: "Не запущена",
      hint: "Установите Ollama с ollama.com и запустите приложение (или `ollama serve`).",
      details: {
        url: base,
        error:
          message === "fetch failed" ? "нет соединения" : message.slice(0, 200),
      },
    };
  }
  ollamaCache = { at: Date.now(), value };
  return value;
}

export async function checkWorker(): Promise<ComponentHealth> {
  try {
    const beat = await db.workerHeartbeat.findUnique({ where: { id: "main" } });
    if (!beat) {
      return {
        id: "worker",
        label: "Worker",
        state: "offline",
        summary: "Ещё не запускался",
        hint: "npm run dev запускает веб-интерфейс вместе с worker; отдельно: npm run worker",
      };
    }
    const age = Date.now() - beat.lastBeatAt.getTime();
    if (age <= WORKER_HEARTBEAT_STALE_MS) {
      const info = parseWorkerInfo(beat.info);
      return {
        id: "worker",
        label: "Worker",
        state: "ok",
        summary: `Работает · ${info.running} из ${count(info.maxConcurrent, "слота", "слотов", "слотов")}`,
        details: {
          pid: beat.pid,
          version: beat.version,
          lastBeatAt: beat.lastBeatAt.toISOString(),
          running: info.running,
          maxConcurrent: info.maxConcurrent,
          browserLaunched: info.browserLaunched,
          browserPages: info.browserPages,
        },
      };
    }
    const graceful = beat.lastBeatAt.getTime() === 0;
    return {
      id: "worker",
      label: "Worker",
      state: "offline",
      summary: graceful ? "Остановлен" : "Нет ответа",
      hint: graceful
        ? "npm run dev запускает веб-интерфейс вместе с worker; отдельно: npm run worker"
        : "Worker перестал отвечать. Перезапустите его: npm run worker — прерванные задачи вернутся в очередь.",
      details: graceful
        ? undefined
        : { lastBeatAt: beat.lastBeatAt.toISOString() },
    };
  } catch {
    return {
      id: "worker",
      label: "Worker",
      state: "error",
      summary: "Нет данных",
      hint: "Статус worker хранится в SQLite — сначала исправьте базу данных.",
    };
  }
}

const WorkerInfoSchema = z
  .object({
    running: z.number().default(0),
    maxConcurrent: z.number().default(2),
    browserLaunched: z.boolean().default(false),
    browserPages: z.number().default(0),
  })
  .catch({
    running: 0,
    maxConcurrent: 2,
    browserLaunched: false,
    browserPages: 0,
  });

function parseWorkerInfo(raw: string | null) {
  try {
    return WorkerInfoSchema.parse(raw ? JSON.parse(raw) : {});
  } catch {
    return WorkerInfoSchema.parse({});
  }
}

let browserCache: {
  at: number;
  value: { ok: boolean; path: string | null; error?: string };
} | null = null;

/** Headless Chromium: installed? enabled in Settings? currently open in the worker? */
export async function checkBrowser(): Promise<ComponentHealth> {
  if (!browserCache || Date.now() - browserCache.at > 60_000) {
    const { browserInstalled } = await import("@/server/research/browser");
    browserCache = { at: Date.now(), value: await browserInstalled() };
  }
  const installed = browserCache.value;
  if (!installed.ok) {
    return {
      id: "browser",
      label: "Playwright",
      state: "not_configured",
      summary: "Chromium не установлен",
      hint: "Выполните: npx playwright install chromium",
      details: { path: installed.path, error: installed.error ?? null },
    };
  }
  let enabled = true;
  try {
    const row = await db.setting.findUnique({ where: { key: "browser" } });
    if (row)
      enabled =
        (JSON.parse(row.value) as { enabled?: boolean }).enabled !== false;
  } catch {
    /* settings unavailable: report installation only */
  }
  if (!enabled) {
    return {
      id: "browser",
      label: "Playwright",
      state: "warning",
      summary: "Отключён в настройках",
      hint: "Настройки → Браузер",
    };
  }
  const beat = await db.workerHeartbeat
    .findUnique({ where: { id: "main" } })
    .catch(() => null);
  const info =
    beat && Date.now() - beat.lastBeatAt.getTime() <= WORKER_HEARTBEAT_STALE_MS
      ? parseWorkerInfo(beat.info)
      : null;
  return {
    id: "browser",
    label: "Playwright",
    state: "ok",
    summary: info?.browserLaunched
      ? `Открыт · страниц: ${info.browserPages}`
      : "Готов · без окна",
    details: { path: installed.path },
  };
}

/**
 * Web search: Tavily (key in Settings) or the self-hosted SearXNG fallback.
 * Optional — without it agents still read the links you give them.
 */
export async function checkSearch(): Promise<ComponentHealth> {
  try {
    const { getSecret } = await import("@/server/ai/secrets");
    const { monthUsage } = await import("@/server/external/cache");
    const { getSettings } = await import("@/server/settings");
    const [key, search] = await Promise.all([getSecret("tavily"), getSettings("search")]);
    if (key) {
      const u = await monthUsage("tavily");
      return {
        id: "search",
        label: "Поиск в сети",
        state: "ok",
        optional: true,
        summary: `Tavily · ${u.credits} кред. за месяц`,
        details: { searxng: search.searxngUrl !== null },
      };
    }
    if (search.searxngUrl)
      return { id: "search", label: "Поиск в сети", state: "ok", optional: true, summary: "SearXNG (без Tavily)" };
    return {
      id: "search",
      label: "Поиск в сети",
      state: "not_configured",
      optional: true,
      summary: "Нет ключа Tavily",
      hint: "Настройки → Поиск в сети",
    };
  } catch {
    return { id: "search", label: "Поиск в сети", state: "not_configured", optional: true, summary: "Нет данных" };
  }
}

const GEMINI_CACHE_MS = 5 * 60_000;
let geminiCache: { at: number; key: string; value: ComponentHealth } | null =
  null;

/**
 * The model the agents use. For Gemini: a key check that spends no tokens
 * (the model's card), cached for 5 minutes; a rate limit the worker is
 * waiting out shows up at once from its heartbeat.
 */
export async function checkLlm(
  ollama: ComponentHealth,
): Promise<ComponentHealth> {
  const { getSettings } = await import("@/server/settings");
  const ai = await getSettings("ai").catch(() => null);
  if (!ai)
    return {
      id: "llm",
      label: "Модель",
      state: "error",
      summary: "Нет данных",
      hint: "Настройки хранятся в SQLite — сначала исправьте базу.",
    };
  if (ai.provider === "ollama") {
    return {
      id: "llm",
      label: "Модель",
      state: ollama.state,
      summary:
        ollama.state === "ok"
          ? "Ollama · работает"
          : ollama.state === "warning"
            ? "Ollama · нет модели"
            : "Ollama · выкл.",
      hint: ollama.hint,
      details: { provider: "ollama", model: ai.model },
    };
  }
  const limit = await workerLimitUntil();
  if (limit) {
    const s = Math.max(1, Math.ceil((limit - Date.now()) / 1000));
    return {
      id: "llm",
      label: "Модель",
      state: "warning",
      summary: `Gemini · лимит ${s} с`,
      hint: "Бесплатный тариф: задачи продолжатся сами после паузы.",
      details: { provider: "gemini", model: ai.geminiModel },
    };
  }
  const { getGeminiKey } = await import("@/server/ai/secrets");
  const key = await getGeminiKey();
  if (!key) {
    return {
      id: "llm",
      label: "Модель",
      state: "not_configured",
      summary: ollama.state === "ok" ? "Ollama · запасная" : "нет ключа Gemini",
      hint: "Вставьте бесплатный ключ из aistudio.google.com в Настройки → Модель ИИ.",
      details: { provider: "gemini", model: ai.geminiModel },
    };
  }
  const cacheKey = `${key.key.slice(-6)}:${ai.geminiModel}`;
  if (
    geminiCache &&
    geminiCache.key === cacheKey &&
    Date.now() - geminiCache.at < GEMINI_CACHE_MS
  )
    return geminiCache.value;
  const { geminiModelInfo } = await import("@/server/ai/gemini");
  const info = await geminiModelInfo(ai.geminiModel);
  const value: ComponentHealth = info.ok
    ? {
        id: "llm",
        label: "Модель",
        state: "ok",
        summary: "Gemini · работает",
        details: { provider: "gemini", model: ai.geminiModel },
      }
    : {
        id: "llm",
        label: "Модель",
        state: info.kind === "network" ? "offline" : "error",
        summary:
          info.kind === "invalid_key"
            ? "неверный ключ"
            : info.kind === "region"
              ? "нет в регионе"
              : info.kind === "model"
                ? "нет модели"
                : info.kind === "network"
                  ? "нет связи"
                  : "Gemini · ошибка",
        hint: info.message,
        details: { provider: "gemini", model: ai.geminiModel },
      };
  // a network blip is re-checked sooner
  geminiCache = {
    at:
      info.ok || info.kind !== "network"
        ? Date.now()
        : Date.now() - GEMINI_CACHE_MS + 30_000,
    key: cacheKey,
    value,
  };
  return value;
}

/** When the worker's Gemini rate-limit pause ends (ms), if it is waiting. */
export async function workerLimitUntil(): Promise<number | null> {
  const beat = await db.workerHeartbeat
    .findUnique({ where: { id: "main" } })
    .catch(() => null);
  if (
    !beat ||
    Date.now() - beat.lastBeatAt.getTime() > WORKER_HEARTBEAT_STALE_MS
  )
    return null;
  try {
    const until = (JSON.parse(beat.info ?? "{}") as { llmLimitUntil?: unknown })
      .llmLimitUntil;
    return typeof until === "number" && until > Date.now() ? until : null;
  } catch {
    return null;
  }
}

export async function getSystemHealth(): Promise<SystemHealth> {
  const database = await checkDatabase();
  const [ollamaRaw, worker, browser, search] = await Promise.all([
    checkOllama(),
    checkWorker(),
    checkBrowser(),
    checkSearch(),
  ]);
  const llm = await checkLlm(ollamaRaw);
  // while Gemini answers, Ollama is the spare: shown, never a problem
  const gemini = llm.details?.provider === "gemini";
  const ollama: ComponentHealth = gemini
    ? {
        ...ollamaRaw,
        optional: true,
        state: ollamaRaw.state === "ok" ? "ok" : "not_configured",
        summary: `Запасная · ${ollamaRaw.summary.toLowerCase()}`,
      }
    : ollamaRaw;
  const components = [llm, database, ollama, worker, browser, search];
  const { overall, summary } = deriveOverall(components);
  return {
    checkedAt: new Date().toISOString(),
    overall,
    overallSummary: summary,
    components,
  };
}
