import { createHash } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { TaskError } from "@/server/errors";
import { getSecret, redact } from "@/server/ai/secrets";
import { cached, recordUsage } from "@/server/external/cache";

/**
 * CJ Dropshipping Open API v2 (no official JS SDK; plain HTTPS).
 * - The API key is exchanged for an access token, kept locally until it
 *   expires (CJ allows that exchange only every few minutes).
 * - Requests are spaced out (CJ limits requests per second) and every
 *   answer is cached for 24 hours.
 * Prices are CJ's own numbers in USD, read through the API.
 */
export const CJ_BASE =
  process.env.CJ_API_BASE ?? "https://developers.cjdropshipping.com/api2.0/v1";
const TOKEN_ROW = "secret.cj.token";
// CJ allows about one request per second
const MIN_GAP_MS = Number(process.env.CJ_MIN_GAP_MS ?? 1100);

const Envelope = z.object({
  code: z.union([z.number(), z.string()]).optional(),
  result: z.boolean().optional(),
  success: z.boolean().optional(),
  message: z.string().nullish(),
  data: z.unknown().optional(),
});

/** CJ errors in plain Russian. */
export function cjError(
  status: number | null,
  message: string,
  key?: string,
): TaskError {
  const detail = redact(message, key).slice(0, 2000);
  const m = message.toLowerCase();
  if (
    status === 401 ||
    /apikey|api key|invalid key|unauthori|authentication fail/.test(m)
  )
    return new TaskError("Неверный API-ключ CJ Dropshipping", {
      retryable: false,
      code: "CJ_INVALID_KEY",
      hint: "Проверьте ключ в Настройки → Поставщики (CJ: Developer → API Key).",
      detail,
    });
  if (
    status === 429 ||
    /too many|frequen|qps|rate limit|limit exceeded/.test(m)
  )
    return new TaskError("CJ ограничил частоту запросов", {
      retryable: true,
      code: "CJ_RATE_LIMIT",
      hint: "Задача будет повторена позже.",
      detail,
    });
  if (status !== null && status >= 500)
    return new TaskError("Сервер CJ временно недоступен", {
      retryable: true,
      code: "CJ_SERVER",
      detail,
    });
  if (status === null)
    return new TaskError("Нет связи с CJ Dropshipping", {
      retryable: true,
      code: "CJ_NETWORK",
      detail,
    });
  return new TaskError("CJ отклонил запрос", {
    retryable: false,
    code: "CJ_REJECTED",
    detail,
  });
}

let lastCall = 0;
async function spaced() {
  const wait = lastCall + MIN_GAP_MS - Date.now();
  lastCall = Math.max(Date.now(), lastCall + MIN_GAP_MS);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
}

async function raw(
  path: string,
  init: {
    method: "GET" | "POST";
    token?: string;
    query?: Record<string, string | number>;
    body?: unknown;
  },
  key: string,
) {
  const url = new URL(`${CJ_BASE}${path}`);
  for (const [k, v] of Object.entries(init.query ?? {}))
    url.searchParams.set(k, String(v));
  await spaced();
  let res: Response;
  try {
    res = await fetch(url, {
      method: init.method,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.token ? { "CJ-Access-Token": init.token } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err) {
    throw cjError(null, err instanceof Error ? err.message : String(err), key);
  }
  await recordUsage("cj", { requests: 1 });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    // not JSON
  }
  const env = Envelope.safeParse(json);
  const ok =
    res.ok &&
    env.success &&
    (env.data.result === true ||
      env.data.success === true ||
      Number(env.data.code) === 200);
  if (!ok)
    throw cjError(
      res.ok
        ? env.success && Number(env.data.code) === 429
          ? 429
          : 400
        : res.status,
      env.success ? (env.data.message ?? text) : text,
      key,
    );
  return env.data.data;
}

const keyHash = (key: string) =>
  createHash("sha256").update(key).digest("hex").slice(0, 16);

/** A valid access token for the saved key (reused until it expires). */
async function accessToken(
  key: string,
  force = false,
): Promise<{ token: string; expiresAt: Date }> {
  const row = await db.setting
    .findUnique({ where: { key: TOKEN_ROW } })
    .catch(() => null);
  if (row && !force) {
    try {
      const t = JSON.parse(row.value) as {
        keyHash: string;
        token: string;
        expiresAt: string;
      };
      if (
        t.keyHash === keyHash(key) &&
        new Date(t.expiresAt).getTime() > Date.now() + 60 * 60 * 1000
      )
        return { token: t.token, expiresAt: new Date(t.expiresAt) };
    } catch {
      // stale format: ask again
    }
  }
  const data = z
    .object({
      accessToken: z.string().min(10),
      accessTokenExpiryDate: z.string().nullish(),
    })
    .safeParse(
      await raw(
        "/authentication/getAccessToken",
        { method: "POST", body: { apiKey: key } },
        key,
      ),
    );
  if (!data.success)
    throw cjError(400, "getAccessToken: нет accessToken в ответе", key);
  const parsed = data.data.accessTokenExpiryDate
    ? new Date(data.data.accessTokenExpiryDate)
    : null;
  // CJ tokens live ~15 days; keep a margin when the date is missing or odd
  const expiresAt =
    parsed && !Number.isNaN(parsed.getTime())
      ? parsed
      : new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
  const value = JSON.stringify({
    keyHash: keyHash(key),
    token: data.data.accessToken,
    expiresAt: expiresAt.toISOString(),
  });
  await db.setting.upsert({
    where: { key: TOKEN_ROW },
    create: { key: TOKEN_ROW, value },
    update: { value },
  });
  return { token: data.data.accessToken, expiresAt };
}

async function requireKey(): Promise<string> {
  const found = await getSecret("cj");
  if (!found)
    throw new TaskError("Не задан API-ключ CJ Dropshipping", {
      retryable: false,
      code: "CJ_NO_KEY",
      hint: "Вставьте ключ в Настройки → Поставщики.",
    });
  return found.key;
}

export async function cjConfigured(): Promise<boolean> {
  return (await getSecret("cj")) !== null;
}

async function authed(
  path: string,
  init: {
    method: "GET" | "POST";
    query?: Record<string, string | number>;
    body?: unknown;
  },
) {
  const key = await requireKey();
  const { token } = await accessToken(key);
  try {
    return await raw(path, { ...init, token }, key);
  } catch (err) {
    // an expired or revoked token: one fresh exchange, then give up
    if (err instanceof TaskError && err.code === "CJ_INVALID_KEY") {
      const fresh = await accessToken(key, true);
      return raw(path, { ...init, token: fresh.token }, key);
    }
    throw err;
  }
}

/** «Проверить»: exchanges the key for a token (no product request). */
export async function cjCheck(): Promise<{ expiresAt: Date }> {
  const key = await requireKey();
  return { expiresAt: (await accessToken(key)).expiresAt };
}

/** CJ prices come as numbers or strings, sometimes ranges «1.20 -- 3.40». */
export function cjMoney(v: unknown): { min: number; max: number } | null {
  if (typeof v === "number")
    return Number.isFinite(v) && v > 0 ? { min: v, max: v } : null;
  if (typeof v !== "string") return null;
  const nums = (v.match(/\d+(?:\.\d+)?/g) ?? [])
    .map(Number)
    .filter((n) => n > 0);
  if (!nums.length) return null;
  return { min: Math.min(...nums), max: Math.max(...nums) };
}

export interface CjProduct {
  pid: string;
  name: string;
  image: string | null;
  price: { min: number; max: number } | null;
}

const ListItem = z.object({
  pid: z.string(),
  productNameEn: z.string().nullish(),
  productName: z.unknown().optional(),
  productImage: z.string().nullish(),
  sellPrice: z.unknown().optional(),
});

export async function cjSearch(
  keyword: string,
  limit = 10,
): Promise<{ products: CjProduct[]; fetchedAt: Date }> {
  const r = await cached("cj", "list", { keyword, limit }, async () => {
    const data = z
      .object({ list: z.array(z.unknown()).nullish() })
      .safeParse(
        await authed("/product/list", {
          method: "GET",
          query: { productNameEn: keyword, pageNum: 1, pageSize: limit },
        }),
      );
    const list = data.success ? (data.data.list ?? []) : [];
    return list
      .map((x) => ListItem.safeParse(x))
      .filter((x) => x.success)
      .map(({ data: p }) => ({
        pid: p.pid,
        name:
          p.productNameEn ??
          (Array.isArray(p.productName)
            ? String(p.productName[0] ?? "")
            : String(p.productName ?? "")),
        image: p.productImage ?? null,
        price: cjMoney(p.sellPrice),
      }));
  });
  return { products: r.value, fetchedAt: r.fetchedAt };
}

export interface CjVariant {
  vid: string;
  name: string;
  price: number | null;
  image: string | null;
}

const Variant = z.object({
  vid: z.string(),
  variantNameEn: z.string().nullish(),
  variantKey: z.string().nullish(),
  variantSellPrice: z.unknown().optional(),
  variantImage: z.string().nullish(),
});

export async function cjProduct(
  pid: string,
): Promise<{
  name: string;
  image: string | null;
  price: { min: number; max: number } | null;
  variants: CjVariant[];
  fetchedAt: Date;
}> {
  const r = await cached("cj", "product", { pid }, async () => {
    const data = z
      .object({
        productNameEn: z.string().nullish(),
        productImage: z.string().nullish(),
        sellPrice: z.unknown().optional(),
        variants: z.array(z.unknown()).nullish(),
      })
      .safeParse(
        await authed("/product/query", { method: "GET", query: { pid } }),
      );
    if (!data.success)
      return {
        name: "",
        image: null,
        price: null,
        variants: [] as CjVariant[],
      };
    const variants = (data.data.variants ?? [])
      .map((v) => Variant.safeParse(v))
      .filter((v) => v.success)
      .map(({ data: v }) => ({
        vid: v.vid,
        name: v.variantNameEn ?? v.variantKey ?? v.vid,
        price: cjMoney(v.variantSellPrice)?.min ?? null,
        image: v.variantImage ?? null,
      }));
    return {
      name: data.data.productNameEn ?? "",
      image: data.data.productImage ?? null,
      price: cjMoney(data.data.sellPrice),
      variants,
    };
  });
  return { ...r.value, fetchedAt: r.fetchedAt };
}

export interface CjShipping {
  method: string;
  price: number;
  daysMin: number | null;
  daysMax: number | null;
}

const Freight = z.object({
  logisticName: z.string().nullish(),
  logisticPrice: z.unknown().optional(),
  logisticAging: z.string().nullish(),
});

/** Shipping options from CJ's calculator: China warehouse → USA, 1 piece. */
export async function cjShippingToUS(
  vid: string,
): Promise<{ options: CjShipping[]; fetchedAt: Date }> {
  const r = await cached("cj", "freight", { vid, to: "US" }, async () => {
    const data = await authed("/logistic/freightCalculate", {
      method: "POST",
      body: {
        startCountryCode: "CN",
        endCountryCode: "US",
        products: [{ quantity: 1, vid }],
      },
    });
    const list = Array.isArray(data) ? data : [];
    return list
      .map((x) => Freight.safeParse(x))
      .filter((x) => x.success)
      .map(({ data: f }) => {
        const days = (f.logisticAging ?? "").match(/\d+/g)?.map(Number) ?? [];
        return {
          method: f.logisticName ?? "доставка CJ",
          price: cjMoney(f.logisticPrice)?.min ?? NaN,
          daysMin: days.length ? Math.min(...days) : null,
          daysMax: days.length ? Math.max(...days) : null,
        };
      })
      .filter((o) => Number.isFinite(o.price))
      .sort((a, b) => a.price - b.price);
  });
  return { options: r.value, fetchedAt: r.fetchedAt };
}

/** A link a person can open in the browser for the CJ product. */
export function cjProductUrl(pid: string, name: string): string {
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || "product";
  return `https://cjdropshipping.com/product/${slug}-p-${pid}.html`;
}
