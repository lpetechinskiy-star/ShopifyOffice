import { db } from "@/lib/db";

/**
 * The Gemini API key. It lives only on this machine: GEMINI_API_KEY in
 * .env.local (wins when set) or a row in the local SQLite. It is never sent
 * to the browser (only a mask with its last 4 characters), never logged and
 * never part of an API response or an export.
 */
const ROW = "secret.gemini";

export type KeySource = "env" | "db";

export async function getGeminiKey(): Promise<{
  key: string;
  source: KeySource;
} | null> {
  const env = process.env.GEMINI_API_KEY?.trim();
  if (env) return { key: env, source: "env" };
  const row = await db.setting
    .findUnique({ where: { key: ROW } })
    .catch(() => null);
  if (!row) return null;
  try {
    const key = (JSON.parse(row.value) as { apiKey?: unknown }).apiKey;
    return typeof key === "string" && key.trim()
      ? { key: key.trim(), source: "db" }
      : null;
  } catch {
    return null;
  }
}

export async function setGeminiKey(key: string | null): Promise<void> {
  if (!key) {
    await db.setting.deleteMany({ where: { key: ROW } });
    return;
  }
  const value = JSON.stringify({ apiKey: key });
  await db.setting.upsert({
    where: { key: ROW },
    create: { key: ROW, value },
    update: { value },
  });
}

/** «••••abcd»: enough to recognise the key, useless to anyone else. */
export function maskKey(key: string): string {
  return `••••${key.slice(-4)}`;
}

/** Removes the key from any text (an error message, a log line). */
export function redact(text: string, key: string | null | undefined): string {
  if (!key) return text;
  return text.split(key).join(maskKey(key));
}
