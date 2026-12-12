import "@/lib/zod-ru";
import { z } from "zod";
import { db } from "@/lib/db";
import { DEFAULT_GEMINI_MODEL } from "@/server/ai/models";

/**
 * Typed application settings stored in the Setting table (one JSON row per
 * group). Defaults are conservative and never invent business numbers:
 * unknown fees stay null until the user enters them.
 */
export const AiSettingsSchema = z.object({
  /** Which model answers: Gemini in the cloud (default) or local Ollama */
  provider: z.enum(["gemini", "ollama"]).default("gemini"),
  /** Gemini model id; the default is on the free tier */
  geminiModel: z.string().trim().min(1).default(DEFAULT_GEMINI_MODEL),
  /** Ollama model name; null until the user picks an installed model */
  model: z.string().min(1).nullable().default(null),
  temperature: z.number().min(0).max(2).default(0.4),
  /** num_ctx passed to Ollama (Gemini sizes its own context) */
  contextTokens: z.number().int().min(1024).max(131072).default(8192),
  /** Per-request timeout */
  timeoutSec: z.number().int().min(10).max(900).default(180),
});

export const BrowserSettingsSchema = z.object({
  enabled: z.boolean().default(true),
  /** Always headless; kept as a setting only to show it explicitly */
  headless: z.literal(true).default(true),
  maxConcurrentPages: z.number().int().min(1).max(4).default(2),
  pageTimeoutSec: z.number().int().min(5).max(120).default(30),
  /** Minimum delay between two requests to the same host */
  perHostDelayMs: z.number().int().min(1000).max(60000).default(3000),
  maxPagesPerTask: z.number().int().min(1).max(20).default(6),
});

export const SearchSettingsSchema = z.object({
  /** Optional self-hosted SearXNG instance, e.g. http://127.0.0.1:8888 */
  searxngUrl: z.string().url().nullable().default(null),
  maxResults: z.number().int().min(1).max(10).default(5),
});

export const WorkerSettingsSchema = z.object({
  maxConcurrentTasks: z.number().int().min(1).max(4).default(2),
});

/** Unit-economics assumptions. null = unknown, never a guessed number. */
export const FinanceSettingsSchema = z.object({
  paymentFeePercent: z.number().min(0).max(20).nullable().default(null),
  paymentFeeFixed: z.number().min(0).max(10).nullable().default(null),
  platformFeePercent: z.number().min(0).max(20).nullable().default(null),
  defaultCpa: z.number().min(0).max(1000).nullable().default(null),
  taxPercent: z.number().min(0).max(50).nullable().default(null),
  otherCostPerOrder: z.number().min(0).max(1000).nullable().default(null),
});

const GROUPS = {
  ai: AiSettingsSchema,
  browser: BrowserSettingsSchema,
  search: SearchSettingsSchema,
  worker: WorkerSettingsSchema,
  finance: FinanceSettingsSchema,
} as const;

export type SettingsGroup = keyof typeof GROUPS;
export type SettingsOf<G extends SettingsGroup> = z.infer<(typeof GROUPS)[G]>;
export type AppSettings = { [G in SettingsGroup]: SettingsOf<G> };

export function settingsSchema<G extends SettingsGroup>(group: G) {
  return GROUPS[group];
}

/**
 * Reads any stored shape without throwing, field by field. Rows saved by an
 * older version (missing fields, renamed or retyped values, a non-object or
 * broken JSON) keep every valid field; anything missing or invalid takes its
 * default. Unknown keys are dropped.
 */
export function migrateSettings<G extends SettingsGroup>(
  group: G,
  raw: unknown,
): SettingsOf<G> {
  const schema = GROUPS[group];
  const whole = schema.safeParse(raw);
  if (whole.success) return whole.data as SettingsOf<G>;
  const src =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const out: Record<string, unknown> = { ...schema.parse({}) };
  for (const [key, field] of Object.entries(schema.shape)) {
    if (!(key in src)) continue;
    const parsed = (field as z.ZodType).safeParse(src[key]);
    if (parsed.success) out[key] = parsed.data;
  }
  return out as SettingsOf<G>;
}

export async function getSettings<G extends SettingsGroup>(
  group: G,
): Promise<SettingsOf<G>> {
  const row = await db.setting.findUnique({ where: { key: group } });
  let raw: unknown = {};
  if (row) {
    try {
      raw = JSON.parse(row.value);
    } catch {
      raw = {};
    }
  }
  return migrateSettings(group, raw);
}

export async function getAllSettings(): Promise<AppSettings> {
  const [ai, browser, search, worker, finance] = await Promise.all([
    getSettings("ai"),
    getSettings("browser"),
    getSettings("search"),
    getSettings("worker"),
    getSettings("finance"),
  ]);
  return { ai, browser, search, worker, finance };
}

export async function saveSettings<G extends SettingsGroup>(
  group: G,
  value: unknown,
): Promise<SettingsOf<G>> {
  const current = await getSettings(group);
  const merged = { ...current, ...(value as object) };
  const parsed = GROUPS[group].parse(merged) as SettingsOf<G>;
  await db.setting.upsert({
    where: { key: group },
    create: { key: group, value: JSON.stringify(parsed) },
    update: { value: JSON.stringify(parsed) },
  });
  return parsed;
}
