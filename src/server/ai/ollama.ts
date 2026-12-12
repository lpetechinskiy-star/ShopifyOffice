import { z } from "zod";
import { getEnv } from "@/lib/env";
import { TaskError, isAbortError } from "@/server/errors";

/** Thin, typed client for the local Ollama HTTP API (http://127.0.0.1:11434). */

const TagsSchema = z.object({
  models: z
    .array(
      z.object({
        name: z.string(),
        size: z.number().optional(),
        modified_at: z.string().optional(),
        details: z
          .object({
            parameter_size: z.string().optional(),
            family: z.string().optional(),
          })
          .partial()
          .optional(),
      }),
    )
    .default([]),
});

const ChatResponseSchema = z.object({
  model: z.string(),
  message: z.object({ role: z.string(), content: z.string() }),
  done: z.boolean().optional(),
  total_duration: z.number().optional(),
  eval_count: z.number().optional(),
  prompt_eval_count: z.number().optional(),
});

export interface OllamaModel {
  name: string;
  sizeBytes: number | null;
  parameterSize: string | null;
  family: string | null;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatRequest {
  model: string;
  messages: ChatMessage[];
  /** JSON schema for structured output (Ollama ≥ 0.5) or "json" */
  format?: Record<string, unknown> | "json";
  temperature?: number;
  contextTokens?: number;
  timeoutMs: number;
  signal?: AbortSignal;
}

export interface ChatResult {
  content: string;
  model: string;
  durationMs: number;
  promptTokens: number | null;
  outputTokens: number | null;
}

function baseUrl(): string {
  return getEnv().OLLAMA_URL.replace(/\/$/, "");
}

function unavailable(cause: string): TaskError {
  return new TaskError(`Ollama недоступна (${cause})`, {
    retryable: false,
    code: "OLLAMA_UNAVAILABLE",
    hint: "Запустите приложение Ollama (или `ollama serve`) и повторите задачу.",
  });
}

export async function ollamaVersion(timeoutMs = 1500): Promise<string> {
  const res = await fetch(`${baseUrl()}/api/version`, {
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return z.object({ version: z.string() }).parse(await res.json()).version;
}

export async function listModels(timeoutMs = 3000): Promise<OllamaModel[]> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl()}/api/tags`, {
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch (err) {
    throw unavailable(err instanceof Error ? err.message : String(err));
  }
  if (!res.ok) throw unavailable(`HTTP ${res.status}`);
  const { models } = TagsSchema.parse(await res.json());
  return models.map((m) => ({
    name: m.name,
    sizeBytes: m.size ?? null,
    parameterSize: m.details?.parameter_size ?? null,
    family: m.details?.family ?? null,
  }));
}

export async function chat(req: ChatRequest): Promise<ChatResult> {
  const signals = [AbortSignal.timeout(req.timeoutMs)];
  if (req.signal) signals.push(req.signal);
  const signal = AbortSignal.any(signals);
  const started = Date.now();
  let res: Response;
  try {
    res = await fetch(`${baseUrl()}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({
        model: req.model,
        messages: req.messages,
        stream: false,
        format: req.format,
        // Keep the model loaded briefly between agent steps, then free memory.
        keep_alive: "5m",
        options: {
          temperature: req.temperature,
          num_ctx: req.contextTokens,
        },
      }),
    });
  } catch (err) {
    if (req.signal?.aborted) throw err;
    if (isAbortError(err)) {
      throw new TaskError(
        `Модель не ответила за ${Math.round(req.timeoutMs / 1000)} с`,
        {
          retryable: true,
          code: "LLM_TIMEOUT",
          hint: "Увеличьте тайм-аут в Настройки → AI или выберите модель поменьше.",
        },
      );
    }
    throw unavailable(err instanceof Error ? err.message : String(err));
  }
  if (res.status === 404) {
    throw new TaskError(`Модель «${req.model}» не найдена в Ollama`, {
      retryable: false,
      code: "MODEL_MISSING",
      hint: `Загрузите её: ollama pull ${req.model} — или выберите другую модель в Настройки → AI.`,
    });
  }
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new TaskError(
      `Ollama вернула ошибку HTTP ${res.status}: ${text.slice(0, 200)}`,
      {
        retryable: res.status >= 500,
        code: "LLM_HTTP",
      },
    );
  }
  const body = ChatResponseSchema.parse(await res.json());
  return {
    content: body.message.content,
    model: body.model,
    durationMs: Date.now() - started,
    promptTokens: body.prompt_eval_count ?? null,
    outputTokens: body.eval_count ?? null,
  };
}
