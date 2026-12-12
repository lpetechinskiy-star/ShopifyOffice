"use server";

import "@/lib/zod-ru";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  calculateUnitEconomics,
  UnitEconomicsInputSchema,
} from "@/lib/finance/unit-economics";
import { OllamaProvider, resolveModel } from "@/server/ai/provider";
import { getSecret, maskKey, setSecret, type SecretName } from "@/server/ai/secrets";
import { queueMissingImages } from "@/server/images/queue";
import { count } from "@/lib/format";
import { getSettings } from "@/server/settings";
import { errorMessage, TaskError } from "@/server/errors";
import { saveSettings, type SettingsGroup } from "@/server/settings";
import { systemEvent } from "@/server/logging";

export interface SettingsState {
  ok: boolean;
  message: string | null;
  fieldErrors: Record<string, string>;
}

type FieldType = "number" | "number?" | "string?" | "bool";
const FIELDS: Record<SettingsGroup, Record<string, FieldType>> = {
  ai: {
    provider: "string?",
    geminiModel: "string?",
    model: "string?",
    temperature: "number",
    contextTokens: "number",
    timeoutSec: "number",
  },
  browser: {
    enabled: "bool",
    maxConcurrentPages: "number",
    pageTimeoutSec: "number",
    perHostDelayMs: "number",
    maxPagesPerTask: "number",
  },
  search: { searxngUrl: "string?", maxResults: "number" },
  worker: { maxConcurrentTasks: "number" },
  finance: {
    paymentFeePercent: "number?",
    paymentFeeFixed: "number?",
    platformFeePercent: "number?",
    defaultCpa: "number?",
    taxPercent: "number?",
    otherCostPerOrder: "number?",
  },
};

function stripTrailingSlashes(s: string): string {
  let end = s.length;
  while (end > 0 && s[end - 1] === "/") end--;
  return s.slice(0, end);
}

function readForm(
  group: SettingsGroup,
  form: FormData,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, type] of Object.entries(FIELDS[group])) {
    const raw = form.get(key);
    const s = typeof raw === "string" ? raw.trim().replace(",", ".") : "";
    if (type === "bool") out[key] = raw === "on" || raw === "true";
    else if (type === "string?")
      out[key] = s === "" ? null : stripTrailingSlashes(s);
    else if (s === "") out[key] = type === "number?" ? null : undefined;
    else out[key] = Number(s);
  }
  return out;
}

export async function saveSettingsAction(
  group: SettingsGroup,
  _prev: SettingsState,
  form: FormData,
): Promise<SettingsState> {
  if (!(group in FIELDS))
    return {
      ok: false,
      message: "Неизвестная группа настроек",
      fieldErrors: {},
    };
  try {
    await saveSettings(group, readForm(group, form));
    await systemEvent("info", "settings", `Обновлены настройки: ${group}`);
    refresh();
    return { ok: true, message: "Сохранено", fieldErrors: {} };
  } catch (err) {
    if (err instanceof z.ZodError) {
      const fieldErrors: Record<string, string> = {};
      for (const i of err.issues) fieldErrors[String(i.path[0])] ??= i.message;
      return { ok: false, message: "Проверьте значения", fieldErrors };
    }
    console.error("[settings] save failed", err);
    return {
      ok: false,
      message: "Не удалось сохранить: база данных недоступна",
      fieldErrors: {},
    };
  }
}

export interface ModelTestResult {
  ok: boolean;
  message: string;
  hint?: string;
  reply?: string;
  durationMs?: number;
}

/**
 * One short request to the selected provider: «работает» with the reply, or
 * the real error in plain Russian (wrong key, no free tier in the region,
 * rate limit). Never downloads models; never echoes the key.
 */
export async function testModelAction(): Promise<ModelTestResult> {
  const started = Date.now();
  try {
    const s = await getSettings("ai");
    if (s.provider === "gemini") {
      // loaded on demand: the SDK never weighs on rendering the settings page
      const { geminiGenerate } = await import("@/server/ai/gemini");
      const res = await geminiGenerate({
        model: s.geminiModel,
        system: "Ты помощник. Отвечай очень коротко.",
        messages: [
          { role: "user", content: "Ответь одним словом по-русски: готов?" },
        ],
        temperature: 0,
        timeoutMs: 30_000,
        // a test shows the limit at once instead of waiting it out
        attempts: 1,
      });
      return {
        ok: true,
        message: `Gemini работает · ${s.geminiModel}`,
        reply: res.text.trim().slice(0, 200),
        durationMs: Date.now() - started,
      };
    }
    const cfg = await resolveModel();
    const reply = await new OllamaProvider().generateText({
      system: "Ты помощник. Отвечай очень коротко.",
      prompt: "Ответь одним словом по-русски: готов?",
      temperature: 0,
      signal: AbortSignal.timeout(Math.min(cfg.timeoutMs, 120_000)),
    });
    return {
      ok: true,
      message: `Ollama работает · ${cfg.model}`,
      reply: reply.slice(0, 200),
      durationMs: Date.now() - started,
    };
  } catch (err) {
    if (err instanceof TaskError)
      return { ok: false, message: err.message, hint: err.hint };
    return { ok: false, message: errorMessage(err) };
  }
}

export interface KeyState {
  ok: boolean;
  message: string | null;
  /** «••••abcd» of the stored key, or null */
  mask: string | null;
}

const KEY_RULES: Record<SecretName, { name: string; ok: (key: string) => boolean }> = {
  gemini: { name: "Gemini", ok: (k) => k.length >= 20 },
  tavily: { name: "Tavily", ok: (k) => /^tvly-[\w-]{10,}$/.test(k) },
  cj: { name: "CJ Dropshipping", ok: (k) => k.length >= 16 },
};

/**
 * Stores (or removes) an API key in the local SQLite. Only its mask comes
 * back. The first Tavily key also queues pictures for products without one.
 */
export async function saveApiKeyAction(
  service: SecretName,
  _prev: KeyState,
  form: FormData,
): Promise<KeyState> {
  const rule = KEY_RULES[service];
  if (!rule) return { ok: false, message: "Неизвестный сервис", mask: null };
  const current = await getSecret(service);
  if (current?.source === "env")
    return {
      ok: false,
      message: "Ключ задан в .env.local — меняйте его там",
      mask: maskKey(current.key),
    };
  const mask = current ? maskKey(current.key) : null;
  try {
    if (form.get("remove") === "1") {
      await setSecret(service, null);
      await systemEvent("info", "settings", `Ключ ${rule.name} удалён`);
      refresh();
      return { ok: true, message: "Ключ удалён", mask: null };
    }
    const raw = form.get("apiKey");
    const key = typeof raw === "string" ? raw.trim() : "";
    if (!key) return { ok: false, message: "Вставьте ключ", mask };
    if (/\s/.test(key) || !rule.ok(key))
      return { ok: false, message: `Это не похоже на ключ ${rule.name}`, mask };
    await setSecret(service, key);
    // the event says that it changed, never what it is
    await systemEvent("info", "settings", `Ключ ${rule.name} обновлён`);
    let message = "Ключ сохранён";
    if (service === "tavily" && !current) {
      const queued = await queueMissingImages().catch(() => null);
      if (queued?.count)
        message = `Ключ сохранён. Подтягиваю картинки для ${count(queued.count, "товара", "товаров", "товаров")} — задача в очереди.`;
    }
    refresh();
    return { ok: true, message, mask: maskKey(key) };
  } catch (err) {
    console.error(
      "[settings] key save failed",
      err instanceof Error ? err.name : "error",
    );
    return {
      ok: false,
      message: "Не удалось сохранить ключ: база данных недоступна",
      mask,
    };
  }
}

export async function saveGeminiKeyAction(
  prev: KeyState,
  form: FormData,
): Promise<KeyState> {
  return saveApiKeyAction("gemini", prev, form);
}

/** «Проверить» for Tavily: the account usage call costs no credits. */
export async function testTavilyAction(): Promise<ModelTestResult> {
  const started = Date.now();
  try {
    const { tavilyAccount } = await import("@/server/external/tavily");
    const a = await tavilyAccount();
    const used =
      a.planUsage !== null && a.planLimit !== null
        ? `использовано ${a.planUsage} из ${a.planLimit} кредитов`
        : a.keyUsage !== null
          ? `использовано ${a.keyUsage}${a.keyLimit !== null ? ` из ${a.keyLimit}` : ""} кредитов`
          : null;
    return {
      ok: true,
      message: ["Tavily работает", a.plan ? `тариф ${a.plan}` : null, used].filter(Boolean).join(" · "),
      durationMs: Date.now() - started,
    };
  } catch (err) {
    if (err instanceof TaskError) return { ok: false, message: err.message, hint: err.hint };
    return { ok: false, message: errorMessage(err) };
  }
}

/** «Проверить» for CJ: exchanges the key for an access token. */
export async function testCjAction(): Promise<ModelTestResult> {
  const started = Date.now();
  try {
    const { cjCheck } = await import("@/server/external/cj");
    const { expiresAt } = await cjCheck();
    return {
      ok: true,
      message: `CJ работает · доступ до ${expiresAt.toLocaleDateString("ru-RU")}`,
      durationMs: Date.now() - started,
    };
  } catch (err) {
    if (err instanceof TaskError) return { ok: false, message: err.message, hint: err.hint };
    return { ok: false, message: errorMessage(err) };
  }
}

const SaveCalc = z.object({
  productId: z.string().min(1).nullable(),
  title: z.string().trim().min(1).max(120),
  input: UnitEconomicsInputSchema,
});

/** Stores a manual calculation from the Profit page as a report (provenance: user). */
export async function saveCalculationAction(
  raw: unknown,
): Promise<{ ok: boolean; message: string }> {
  const parsed = SaveCalc.safeParse(raw);
  if (!parsed.success)
    return { ok: false, message: "Некорректные данные расчёта" };
  const { productId, title, input } = parsed.data;
  const result = calculateUnitEconomics(input);
  const provenance = Object.fromEntries(
    Object.keys(input).map((k) => [
      k,
      input[k as keyof typeof input] === null ? "unknown" : "user",
    ]),
  );
  try {
    await db.report.create({
      data: {
        kind: "profit",
        title: `Расчёт: ${title}`,
        summary: result.complete
          ? `Чистая прибыль на заказ $${result.netProfit}, CPA безубыточности $${result.breakEvenCpa}.`
          : `Неполный расчёт: не хватает ${result.missing.map((m) => m.label).join(", ")}.`,
        data: JSON.stringify({
          input,
          result,
          scenarios: [],
          provenance,
          manual: true,
        }),
        productId,
      },
    });
    refresh();
    return { ok: true, message: "Расчёт сохранён" };
  } catch (err) {
    console.error("[profit] save failed", err);
    return { ok: false, message: "Не удалось сохранить расчёт" };
  }
}
