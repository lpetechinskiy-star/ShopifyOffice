import { z } from "zod";
import { getSettings } from "@/server/settings";
import { TaskError } from "@/server/errors";
import { chat, listModels, type ChatMessage } from "@/server/ai/ollama";

/**
 * Provider-agnostic LLM layer. Today only the local Ollama provider exists;
 * other providers can implement the same interface later.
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
  generateStructured<T>(req: StructuredRequest<T>): Promise<StructuredResult<T>>;
  generateText(req: { system: string; prompt: string; temperature?: number; signal?: AbortSignal }): Promise<string>;
}

/** JSON Schema for Ollama's `format` field. */
export function toOllamaSchema(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema, { target: "draft-7", unrepresentable: "any" }) as Record<string, unknown>;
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

export async function resolveModel(): Promise<{ model: string; temperature: number; contextTokens: number; timeoutMs: number }> {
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
  return { model: s.model, temperature: s.temperature, contextTokens: s.contextTokens, timeoutMs: s.timeoutSec * 1000 };
}

export class OllamaProvider implements LlmProvider {
  readonly id = "ollama";

  async generateText(req: { system: string; prompt: string; temperature?: number; signal?: AbortSignal }): Promise<string> {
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

  async generateStructured<T>(req: StructuredRequest<T>): Promise<StructuredResult<T>> {
    const cfg = await resolveModel();
    const format = toOllamaSchema(req.schema);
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
      const res = await chat({
        model: cfg.model,
        messages,
        format,
        temperature: req.temperature ?? cfg.temperature,
        contextTokens: cfg.contextTokens,
        timeoutMs: cfg.timeoutMs,
        signal: req.signal,
      });
      totalMs += res.durationMs;
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(stripFences(res.content));
      } catch {
        lastError = "модель ответила не в формате JSON";
        messages.push({ role: "assistant", content: res.content.slice(0, 4000) });
        messages.push({ role: "user", content: "Ответ не является валидным JSON. Верни исправленный JSON по схеме, без пояснений." });
        continue;
      }
      const result = req.schema.safeParse(parsedJson);
      if (result.success) return { data: result.data, model: res.model, durationMs: totalMs, repairs: attempt };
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
      hint: "Повторите задачу; если ошибка повторяется — выберите более крупную модель.",
    });
  }
}

let provider: LlmProvider | null = null;
export function getLlm(): LlmProvider {
  provider ??= new OllamaProvider();
  return provider;
}
