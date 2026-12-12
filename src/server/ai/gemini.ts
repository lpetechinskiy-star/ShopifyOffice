import {
  ApiError,
  GoogleGenAI,
  ThinkingLevel,
  type Content,
} from "@google/genai";
import { TaskError, isAbortError } from "@/server/errors";
import { getGeminiKey, redact } from "@/server/ai/secrets";

/**
 * Google Gemini through the official SDK (@google/genai), tuned for the free
 * tier: at most two requests at once, and a 429 is retried with exponential
 * pauses (up to 5 attempts) while the worker shows «Лимит Gemini, продолжу
 * через N с» on the office board.
 */

export { GEMINI_MODELS, DEFAULT_GEMINI_MODEL } from "@/server/ai/models";

const MAX_ATTEMPTS = 5;
const MAX_PARALLEL = 2;
const BASE_DELAY_MS = 2_000;
const MAX_DELAY_MS = 60_000;

/* ------------------------------------------------------------------ */
/* Rate-limit state (read by the worker's heartbeat)                   */
/* ------------------------------------------------------------------ */

let limitUntil = 0;
/** When Gemini's rate limit lets the next request through (ms), or null. */
export function geminiLimitUntil(): number | null {
  return limitUntil > Date.now() ? limitUntil : null;
}

/* ------------------------------------------------------------------ */
/* Two requests at a time                                              */
/* ------------------------------------------------------------------ */

let active = 0;
const waiting: (() => void)[] = [];
async function slot<T>(fn: () => Promise<T>): Promise<T> {
  if (active >= MAX_PARALLEL) await new Promise<void>((r) => waiting.push(r));
  active++;
  try {
    return await fn();
  } finally {
    active--;
    waiting.shift()?.();
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const t = setTimeout(() => {
      signal?.removeEventListener("abort", stop);
      resolve();
    }, ms);
    const stop = () => {
      clearTimeout(t);
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", stop, { once: true });
  });
}

/* ------------------------------------------------------------------ */
/* Errors, in Russian and without the key                              */
/* ------------------------------------------------------------------ */

export type GeminiErrorKind =
  | "invalid_key"
  | "region"
  | "rate_limit"
  | "daily_limit"
  | "model"
  | "server"
  | "network"
  | "schema"
  | "bad_request"
  | "other";

export function classifyGeminiError(
  status: number | null,
  message: string,
): GeminiErrorKind {
  const m = message.toLowerCase();
  if (status === 429 || m.includes("resource_exhausted"))
    return /per ?day|perday|daily/.test(m) ? "daily_limit" : "rate_limit";
  if (
    /api key not valid|api_key_invalid|invalid api key|api key expired|unauthenticated/.test(
      m,
    ) ||
    status === 401
  )
    return "invalid_key";
  if (
    /location is not supported|not available in your country|free tier is not available|failed_precondition/.test(
      m,
    )
  )
    return "region";
  if (status === 403) return "invalid_key";
  if (
    status === 404 ||
    /not found for api version|is not found|not supported for generatecontent/.test(
      m,
    )
  )
    return "model";
  if (/too many states|schema|response_schema|responsejsonschema/.test(m))
    return "schema";
  if (status !== null && status >= 500) return "server";
  if (status === 400) return "bad_request";
  if (status === null) return "network";
  return "other";
}

const MESSAGES: Record<
  GeminiErrorKind,
  { message: string; hint?: string; retryable: boolean }
> = {
  invalid_key: {
    message: "Неверный API-ключ Gemini",
    hint: "Создайте ключ на aistudio.google.com (Get API key) и вставьте его в Настройки → Модель ИИ.",
    retryable: false,
  },
  region: {
    message: "Бесплатный тариф Gemini недоступен в вашем регионе",
    hint: "Включите оплату в Google AI Studio или переключитесь на Ollama в Настройки → Модель ИИ.",
    retryable: false,
  },
  rate_limit: {
    message: "Превышен лимит запросов Gemini (бесплатный тариф)",
    hint: "Подождите минуту или уменьшите число задач одновременно; задача будет повторена.",
    retryable: true,
  },
  daily_limit: {
    message: "Исчерпан дневной лимит бесплатного тарифа Gemini",
    hint: "Лимит обновится завтра. Сейчас можно переключиться на Ollama в Настройки → Модель ИИ.",
    retryable: false,
  },
  model: {
    message: "Модель Gemini не найдена или недоступна для этого ключа",
    hint: "Выберите другую модель в Настройки → Модель ИИ.",
    retryable: false,
  },
  server: {
    message: "Сервер Gemini временно недоступен",
    hint: "Задача будет повторена.",
    retryable: true,
  },
  network: {
    message: "Нет связи с Gemini",
    hint: "Проверьте интернет-соединение.",
    retryable: true,
  },
  schema: {
    message: "Gemini не принял формат ответа: схема слишком сложная",
    hint: "Это ошибка приложения, а не ваших данных; полный текст — в «Подробнее».",
    retryable: false,
  },
  bad_request: {
    message: "Gemini отклонил запрос (ошибка 400)",
    retryable: false,
  },
  other: { message: "Gemini вернул ошибку", retryable: false },
};

function toTaskError(kind: GeminiErrorKind, detail: string): TaskError {
  const m = MESSAGES[kind];
  // short Russian text up front; the provider's own text behind «Подробнее»
  return new TaskError(m.message, {
    retryable: m.retryable,
    hint: m.hint,
    code: `GEMINI_${kind.toUpperCase()}`,
    detail: detail.slice(0, 4000),
  });
}

/** The server's suggested pause ("retryDelay": "23s"), if any. */
function retryDelayMs(message: string): number | null {
  const match = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(message);
  return match ? Math.ceil(Number(match[1]) * 1000) : null;
}

/* ------------------------------------------------------------------ */
/* Client and request                                                  */
/* ------------------------------------------------------------------ */

let client: { key: string; ai: GoogleGenAI } | null = null;
function clientFor(key: string): GoogleGenAI {
  if (client?.key !== key) {
    // the SDK's own retries are off: ours wait for the rate limit, show it,
    // and stop on errors a retry cannot fix
    client = {
      key,
      ai: new GoogleGenAI({
        apiKey: key,
        httpOptions: { retryOptions: { attempts: 1 } },
      }),
    };
  }
  return client.ai;
}

export interface GeminiMessage {
  role: "user" | "assistant";
  content: string;
}

export interface GeminiRequest {
  model: string;
  system: string;
  messages: GeminiMessage[];
  /**
   * JSON mode: responseMimeType application/json only. The format is
   * described in the prompt and checked locally; a responseSchema is not
   * sent because Gemini refuses large ones («too many states»).
   */
  json?: boolean;
  temperature?: number;
  timeoutMs: number;
  signal?: AbortSignal;
  /** Called before each pause for the rate limit (seconds to wait). */
  onWait?: (seconds: number) => void;
  /** Override the attempts on 429 (the settings test makes only one). */
  attempts?: number;
}

/** Gemini 3+ and 4 take a thinking level: «low» keeps replies fast and the free quota longer. */
function thinkingFor(model: string) {
  return /^gemini-(3|4)/.test(model)
    ? { thinkingLevel: ThinkingLevel.LOW }
    : undefined;
}

export async function geminiGenerate(
  req: GeminiRequest,
): Promise<{ text: string; model: string; durationMs: number }> {
  const found = await getGeminiKey();
  if (!found) {
    throw new TaskError("Не задан API-ключ Gemini", {
      retryable: false,
      code: "GEMINI_NO_KEY",
      hint: "Получите бесплатный ключ на aistudio.google.com и вставьте его в Настройки → Модель ИИ (или переключитесь на Ollama).",
    });
  }
  const { key } = found;
  const ai = clientFor(key);
  const contents: Content[] = req.messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));
  const attempts = req.attempts ?? MAX_ATTEMPTS;
  const started = Date.now();

  for (let attempt = 1; ; attempt++) {
    const wait = limitUntil - Date.now();
    if (wait > 0) {
      req.onWait?.(Math.ceil(wait / 1000));
      await sleep(wait, req.signal);
    }
    try {
      const res = await slot(() =>
        ai.models.generateContent({
          model: req.model,
          contents,
          config: {
            systemInstruction: req.system,
            temperature: req.temperature,
            thinkingConfig: thinkingFor(req.model),
            ...(req.json ? { responseMimeType: "application/json" } : {}),
            abortSignal: AbortSignal.any([
              AbortSignal.timeout(req.timeoutMs),
              ...(req.signal ? [req.signal] : []),
            ]),
          },
        }),
      );
      const text = res.text ?? "";
      if (!text.trim()) {
        const reason =
          res.candidates?.[0]?.finishReason ??
          res.promptFeedback?.blockReason ??
          "пустой ответ";
        throw new TaskError(`Gemini не вернул текст (${reason})`, {
          retryable: true,
          code: "GEMINI_EMPTY",
        });
      }
      return {
        text,
        model: res.modelVersion ?? req.model,
        durationMs: Date.now() - started,
      };
    } catch (err) {
      if (req.signal?.aborted) throw err;
      if (err instanceof TaskError) throw err;
      if (isAbortError(err)) {
        throw new TaskError(
          `Gemini не ответил за ${Math.round(req.timeoutMs / 1000)} с`,
          {
            retryable: true,
            code: "LLM_TIMEOUT",
            hint: "Увеличьте тайм-аут в Настройки → Модель ИИ.",
          },
        );
      }
      const status = err instanceof ApiError ? err.status : null;
      const detail = redact(
        err instanceof Error ? err.message : String(err),
        key,
      );
      const kind = classifyGeminiError(status, detail);
      if (kind === "rate_limit" && attempt < attempts) {
        // exponential: 2, 4, 8, 16 s, or longer when the server asks for it
        const pause = Math.min(
          MAX_DELAY_MS,
          Math.max(
            retryDelayMs(detail) ?? 0,
            BASE_DELAY_MS * 2 ** (attempt - 1),
          ),
        );
        limitUntil = Math.max(limitUntil, Date.now() + pause);
        continue;
      }
      throw toTaskError(kind, detail);
    }
  }
}

/** A cheap check that the key and model work, for the sidebar: reads the model's card, spends no tokens. */
export async function geminiModelInfo(
  model: string,
  timeoutMs = 4000,
): Promise<
  | { ok: true }
  | { ok: false; kind: GeminiErrorKind | "no_key"; message: string }
> {
  const found = await getGeminiKey();
  if (!found)
    return { ok: false, kind: "no_key", message: "Не задан API-ключ" };
  try {
    await clientFor(found.key).models.get({
      model,
      config: { abortSignal: AbortSignal.timeout(timeoutMs) },
    });
    return { ok: true };
  } catch (err) {
    const status = err instanceof ApiError ? err.status : null;
    const detail = redact(
      err instanceof Error ? err.message : String(err),
      found.key,
    );
    const kind = isAbortError(err)
      ? "network"
      : classifyGeminiError(status, detail);
    return { ok: false, kind, message: MESSAGES[kind].message };
  }
}
