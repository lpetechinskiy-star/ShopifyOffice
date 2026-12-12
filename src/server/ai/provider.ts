import { z } from "zod";
import { getSettings } from "@/server/settings";
import { TaskError } from "@/server/errors";
import { chat, listModels, type ChatMessage } from "@/server/ai/ollama";
import type * as GeminiModule from "@/server/ai/gemini";
import { getGeminiKey } from "@/server/ai/secrets";
import { describeJsonShape } from "@/server/ai/json-shape";

/** The SDK loads only when Gemini is actually called. */
async function geminiGenerate(
  ...args: Parameters<typeof GeminiModule.geminiGenerate>
): ReturnType<typeof GeminiModule.geminiGenerate> {
  const { geminiGenerate: generate } = await import("@/server/ai/gemini");
  return generate(...args);
}

/**
 * Provider-agnostic LLM layer: Google Gemini (cloud, the default) or a local
 * Ollama model (the fallback), chosen in Settings → Модель ИИ. Every agent
 * asks through `getLlm()`, which resolves the provider on each request, so
 * a change in Settings applies at once. Structured replies go through the
 * same Zod schemas and repair loop whichever model answers.
 */
export interface StructuredRequest<T> {
  system: string;
  prompt: string;
  schema: z.ZodType<T>;
  temperature?: number;
  signal?: AbortSignal;
  /** How many times to ask the model to repair invalid JSON (default 1) */
  maxRepairs?: number;
}

export interface StructuredResult<T> {
  data: T;
  model: string;
  durationMs: number;
  repairs: number;
}

export interface LlmProvider {
  readonly id: string;
  generateStructured<T>(
    req: StructuredRequest<T>,
  ): Promise<StructuredResult<T>>;
  generateText(req: {
    system: string;
    prompt: string;
    temperature?: number;
    signal?: AbortSignal;
  }): Promise<string>;
}

/** JSON Schema for Ollama's `format` field and Gemini's `responseJsonSchema`. */
export function toJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema, {
    target: "draft-7",
    unrepresentable: "any",
  }) as Record<string, unknown>;
  delete json.$schema;
  return json;
}

function stripFences(text: string): string {
  const t = text.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(t);
  return fenced ? fenced[1] : t;
}

function describeIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 8)
    .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
    .join("; ");
}

export async function resolveModel(): Promise<{
  model: string;
  temperature: number;
  contextTokens: number;
  timeoutMs: number;
}> {
  const s = await getSettings("ai");
  const installed = await listModels();
  if (installed.length === 0) {
    throw new TaskError("В Ollama не загружено ни одной модели", {
      retryable: false,
      code: "NO_MODELS",
      hint: "Выполните в терминале: ollama pull qwen2.5:7b (или qwen2.5:3b для 8 ГБ RAM).",
    });
  }
  if (!s.model) {
    throw new TaskError("Модель не выбрана", {
      retryable: false,
      code: "MODEL_NOT_SELECTED",
      hint: "Выберите установленную модель в Настройки → AI.",
    });
  }
  if (!installed.some((m) => m.name === s.model)) {
    throw new TaskError(`Выбранная модель «${s.model}» не установлена`, {
      retryable: false,
      code: "MODEL_MISSING",
      hint: `Выполните: ollama pull ${s.model} — или выберите другую модель в Настройки → AI.`,
    });
  }
  return {
    model: s.model,
    temperature: s.temperature,
    contextTokens: s.contextTokens,
    timeoutMs: s.timeoutSec * 1000,
  };
}

export class OllamaProvider implements LlmProvider {
  readonly id = "ollama";

  async generateText(req: {
    system: string;
    prompt: string;
    temperature?: number;
    signal?: AbortSignal;
  }): Promise<string> {
    const cfg = await resolveModel();
    const res = await chat({
      model: cfg.model,
      messages: [
        { role: "system", content: req.system },
        { role: "user", content: req.prompt },
      ],
      temperature: req.temperature ?? cfg.temperature,
      contextTokens: cfg.contextTokens,
      timeoutMs: cfg.timeoutMs,
      signal: req.signal,
    });
    return res.content.trim();
  }

  async generateStructured<T>(
    req: StructuredRequest<T>,
  ): Promise<StructuredResult<T>> {
    const cfg = await resolveModel();
    const format = toJsonSchema(req.schema);
    return structured(req, async (messages) => {
      const res = await chat({
        model: cfg.model,
        messages,
        format,
        temperature: req.temperature ?? cfg.temperature,
        contextTokens: cfg.contextTokens,
        timeoutMs: cfg.timeoutMs,
        signal: req.signal,
      });
      return {
        content: res.content,
        model: res.model,
        durationMs: res.durationMs,
      };
    });
  }
}

/**
 * Ask for JSON, validate it with the schema, and on a bad reply show the
 * model its answer and the problems and ask again (`maxRepairs` times).
 */
async function structured<T>(
  req: StructuredRequest<T>,
  send: (
    messages: ChatMessage[],
  ) => Promise<{ content: string; model: string; durationMs: number }>,
): Promise<StructuredResult<T>> {
  const messages: ChatMessage[] = [
    {
      role: "system",
      content: `${req.system}\n\nОтвечай ТОЛЬКО валидным JSON, строго по заданной схеме. Не добавляй текст вне JSON.`,
    },
    { role: "user", content: req.prompt },
  ];
  const maxRepairs = req.maxRepairs ?? 1;
  let totalMs = 0;
  let lastError = "";
  for (let attempt = 0; attempt <= maxRepairs; attempt++) {
    const res = await send(messages);
    totalMs += res.durationMs;
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(stripFences(res.content));
    } catch {
      lastError = "модель ответила не в формате JSON";
      messages.push({ role: "assistant", content: res.content.slice(0, 4000) });
      messages.push({
        role: "user",
        content:
          "Ответ не является валидным JSON. Верни исправленный JSON по схеме, без пояснений.",
      });
      continue;
    }
    const result = req.schema.safeParse(parsedJson);
    if (result.success)
      return {
        data: result.data,
        model: res.model,
        durationMs: totalMs,
        repairs: attempt,
      };
    lastError = describeIssues(result.error);
    messages.push({ role: "assistant", content: res.content.slice(0, 4000) });
    messages.push({
      role: "user",
      content: `JSON не прошёл проверку: ${lastError}. Исправь и верни полный JSON по схеме.`,
    });
  }
  throw new TaskError(`Модель вернула некорректный результат: ${lastError}`, {
    retryable: true,
    code: "LLM_INVALID_OUTPUT",
    hint: "Повторите задачу; если ошибка повторяется — выберите другую модель в Настройки → Модель ИИ.",
  });
}

export class GeminiProvider implements LlmProvider {
  readonly id = "gemini";

  private async config() {
    const s = await getSettings("ai");
    return {
      model: s.geminiModel,
      temperature: s.temperature,
      timeoutMs: s.timeoutSec * 1000,
    };
  }

  async generateText(req: {
    system: string;
    prompt: string;
    temperature?: number;
    signal?: AbortSignal;
  }): Promise<string> {
    const cfg = await this.config();
    const res = await geminiGenerate({
      model: cfg.model,
      system: req.system,
      messages: [{ role: "user", content: req.prompt }],
      temperature: req.temperature ?? cfg.temperature,
      timeoutMs: cfg.timeoutMs,
      signal: req.signal,
    });
    return res.text.trim();
  }

  async generateStructured<T>(
    req: StructuredRequest<T>,
  ): Promise<StructuredResult<T>> {
    const cfg = await this.config();
    // No responseSchema: Gemini refuses large schemas («too many states»).
    // JSON mode + the format in the prompt; Zod checks the reply locally.
    const shape = describeJsonShape(toJsonSchema(req.schema));
    return structured(req, async (messages) => {
      const [system, ...rest] = messages;
      const res = await geminiGenerate({
        model: cfg.model,
        system: `${system.content}\n\n${geminiFormatNote(shape)}`,
        messages: rest.map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: m.content,
        })),
        json: true,
        temperature: req.temperature ?? cfg.temperature,
        timeoutMs: cfg.timeoutMs,
        signal: req.signal,
      });
      return {
        content: res.text,
        model: res.model,
        durationMs: res.durationMs,
      };
    });
  }
}

/** The format section of the system prompt for Gemini's JSON mode. */
export function geminiFormatNote(shape: string): string {
  return [
    "Формат ответа — один JSON-объект такой структуры (TypeScript-нотация):",
    shape,
    "Поле с «?» можно не указывать; null — если значение неизвестно. Строки в кавычках через | — допустимые значения. Не добавляй других полей и текста вне JSON.",
  ].join("\n");
}

export interface ResolvedLlm {
  provider: LlmProvider;
  id: "gemini" | "ollama";
  model: string;
  /** Gemini is chosen but has no key: the local model stands in. */
  fallback: boolean;
}

const gemini = new GeminiProvider();
const ollama = new OllamaProvider();

/**
 * The provider for the next request. Gemini without a key falls back to
 * Ollama when a local model is ready; otherwise the error says what to do.
 */
export async function resolveLlm(): Promise<ResolvedLlm> {
  const s = await getSettings("ai");
  if (s.provider === "ollama") {
    const cfg = await resolveModel();
    return {
      provider: ollama,
      id: "ollama",
      model: cfg.model,
      fallback: false,
    };
  }
  if (await getGeminiKey())
    return {
      provider: gemini,
      id: "gemini",
      model: s.geminiModel,
      fallback: false,
    };
  try {
    const cfg = await resolveModel();
    return { provider: ollama, id: "ollama", model: cfg.model, fallback: true };
  } catch (err) {
    const why = err instanceof Error ? err.message : String(err);
    throw new TaskError(
      `Не задан API-ключ Gemini, а запасная Ollama не готова (${why})`,
      {
        retryable: false,
        code: "GEMINI_NO_KEY",
        hint: "Получите бесплатный ключ на aistudio.google.com и вставьте его в Настройки → Модель ИИ.",
      },
    );
  }
}

/** Every agent's model: resolved per request, so Settings apply at once. */
class SelectedProvider implements LlmProvider {
  readonly id = "selected";
  async generateText(req: {
    system: string;
    prompt: string;
    temperature?: number;
    signal?: AbortSignal;
  }) {
    return (await resolveLlm()).provider.generateText(req);
  }
  async generateStructured<T>(req: StructuredRequest<T>) {
    return (await resolveLlm()).provider.generateStructured(req);
  }
}

let provider: LlmProvider | null = null;
export function getLlm(): LlmProvider {
  provider ??= new SelectedProvider();
  return provider;
}
