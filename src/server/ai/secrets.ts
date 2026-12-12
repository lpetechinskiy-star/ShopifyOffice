import { db } from "@/lib/db";

/**
 * API keys (Gemini, Tavily, CJ). Each lives only on this machine: in
 * .env.local (wins when set) or a row in the local SQLite. A key is never
 * sent to the browser (only a mask with its last 4 characters), never
 * logged and never part of an API response or an export.
 */
export type SecretName = "gemini" | "tavily" | "cj";

/** .env.local names; a key there wins over the one saved in Settings. */
export const SECRET_ENV: Record<SecretName, string> = {
  gemini: "GEMINI_API_KEY",
  tavily: "TAVILY_API_KEY",
  cj: "CJ_API_KEY",
};

const rowOf = (name: SecretName) => `secret.${name}`;

export type KeySource = "env" | "db";

export async function getSecret(name: SecretName): Promise<{
  key: string;
  source: KeySource;
} | null> {
  const env = process.env[SECRET_ENV[name]]?.trim();
  if (env) return { key: env, source: "env" };
  const row = await db.setting
    .findUnique({ where: { key: rowOf(name) } })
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

export async function setSecret(
  name: SecretName,
  key: string | null,
): Promise<void> {
  const row = rowOf(name);
  if (!key) {
    await db.setting.deleteMany({ where: { key: row } });
    return;
  }
  const value = JSON.stringify({ apiKey: key });
  await db.setting.upsert({
    where: { key: row },
    create: { key: row, value },
    update: { value },
  });
}

export const getGeminiKey = () => getSecret("gemini");
export const setGeminiKey = (key: string | null) => setSecret("gemini", key);

/** «••••abcd»: enough to recognise the key, useless to anyone else. */
export function maskKey(key: string): string {
  return `••••${key.slice(-4)}`;
}

/** Removes the key from any text (an error message, a log line). */
export function redact(text: string, key: string | null | undefined): string {
  if (!key) return text;
  return text.split(key).join(maskKey(key));
}
