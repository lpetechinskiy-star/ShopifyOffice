import { db } from "@/lib/db";
import { isAbortError, TaskError } from "@/server/errors";
import {
  cjConfigured,
  cjProduct,
  cjProductUrl,
  cjSearch,
  cjShippingToUS,
  type CjVariant,
} from "@/server/external/cj";
import { tavilyConfigured, tavilySearch } from "@/server/external/tavily";
import { attachCandidates } from "@/server/images/store";
import {
  platformOf,
  priceFromText,
  SUPPLIER_SITES,
} from "@/server/research/prices";

/**
 * Real supplier offers for a product. CJ Dropshipping first: price,
 * variants and the shipping quote to the USA from its calculator. If CJ has
 * no such product (or no key), offers found through Tavily on AliExpress and
 * Alibaba, honestly marked «цена со страницы, без доставки».
 */
export const PAGE_PRICE_NOTE = "цена со страницы, без доставки";

export interface SourcingOptions {
  taskId: string;
  signal?: AbortSignal;
  log: (message: string, level?: "info" | "warn") => Promise<void>;
}

export interface SourcedSupplier {
  id: string;
  name: string;
  url: string | null;
  platform: string;
}

const STOP = new Set([
  "the",
  "a",
  "an",
  "for",
  "and",
  "with",
  "of",
  "to",
  "in",
  "on",
  "set",
  "pcs",
  "new",
]);

function words(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
}

/** Share of the query's words found in a candidate's name (0…1). */
export function nameMatch(query: string, candidate: string): number {
  const q = words(query);
  if (!q.length) return 0;
  const c = new Set(words(candidate).flatMap((w) => [w, w.replace(/s$/, "")]));
  return (
    q.filter((w) => c.has(w) || c.has(w.replace(/s$/, ""))).length / q.length
  );
}

/** The CJ result that matches the product name best, or null below 50 %. */
export function bestCjMatch<T extends { name: string }>(
  query: string,
  products: T[],
): T | null {
  let best: T | null = null;
  let score = 0;
  for (const p of products) {
    const s = nameMatch(query, p.name);
    if (s > score) [best, score] = [p, s];
  }
  return score >= 0.5 ? best : null;
}

export function cheapestVariant(variants: CjVariant[]): CjVariant | null {
  return (
    variants
      .filter((v) => v.price !== null)
      .sort((a, b) => (a.price ?? 0) - (b.price ?? 0))[0] ?? null
  );
}

async function cjStep(
  product: { id: string },
  query: string,
  opts: SourcingOptions,
): Promise<SourcedSupplier | null> {
  const { products, fetchedAt: listedAt } = await cjSearch(query, 10);
  const match = bestCjMatch(query, products);
  if (!match) {
    await opts.log(
      `CJ: «${query}» не найден${products.length ? ` (похожих по названию нет среди ${products.length})` : ""}`,
    );
    return null;
  }
  const detail = await cjProduct(match.pid);
  const variant = cheapestVariant(detail.variants);
  const unitPrice =
    variant?.price ?? detail.price?.min ?? match.price?.min ?? null;
  if (unitPrice === null) {
    await opts.log(`CJ: у «${match.name}» нет цены — пропускаю`, "warn");
    return null;
  }
  const shipping = variant ? await cjShippingToUS(variant.vid) : null;
  const best = shipping?.options[0] ?? null;
  const name = detail.name || match.name;
  const url = cjProductUrl(match.pid, name);
  const checkedAt = shipping?.fetchedAt ?? detail.fetchedAt ?? listedAt;

  const source = await db.source.create({
    data: {
      url,
      title: `CJ Dropshipping: ${name}`,
      method: "api",
      status: "ok",
      dataType: "supplier_page",
      reliability: "verified",
      data: JSON.stringify({
        pid: match.pid,
        variants: detail.variants.length,
        shipping: shipping?.options ?? [],
      }),
      excerpt: `CJ API: ${name}; цена $${unitPrice}${best ? `; доставка в США $${best.price} (${best.method})` : ""}`,
      retrievedAt: checkedAt,
      taskId: opts.taskId,
      productId: product.id,
    },
  });

  const data = {
    name: `CJ Dropshipping — ${name}`.slice(0, 120),
    url,
    productId: product.id,
    unitPrice,
    shippingCost: best?.price ?? null,
    shippingDaysMin: best?.daysMin ?? null,
    shippingDaysMax: best?.daysMax ?? null,
    shippingOptions: JSON.stringify(
      (shipping?.options ?? [])
        .slice(0, 5)
        .map(
          (o) =>
            `${o.method}: $${o.price}${o.daysMin !== null ? `, ${o.daysMin}–${o.daysMax} дн.` : ""}`,
        ),
    ),
    platform: "CJ",
    priceBasis: "api",
    priceNote: best ? null : "доставка в США не рассчитана CJ",
    priceCheckedAt: checkedAt,
    variants: JSON.stringify(detail.variants.slice(0, 30)),
    externalId: match.pid,
    reliability: "medium",
    method: "api",
    sourceId: source.id,
    taskId: opts.taskId,
  };
  const existing = await db.supplier.findFirst({
    where: { productId: product.id, platform: "CJ", externalId: match.pid },
  });
  const row = existing
    ? await db.supplier.update({ where: { id: existing.id }, data })
    : await db.supplier.create({ data });

  await db.pricePoint.deleteMany({
    where: {
      productId: product.id,
      platform: "CJ",
      kind: { in: ["supplier", "shipping"] },
    },
  });
  await db.pricePoint.create({
    data: {
      productId: product.id,
      kind: "supplier",
      amount: unitPrice,
      platform: "CJ",
      label: variant?.name ?? name,
      url,
      basis: "api",
      sourceId: source.id,
      taskId: opts.taskId,
      retrievedAt: detail.fetchedAt,
    },
  });
  if (best) {
    await db.pricePoint.create({
      data: {
        productId: product.id,
        kind: "shipping",
        amount: best.price,
        platform: "CJ",
        label: best.method,
        url,
        basis: "api",
        daysMin: best.daysMin,
        daysMax: best.daysMax,
        sourceId: source.id,
        taskId: opts.taskId,
        retrievedAt: shipping!.fetchedAt,
      },
    });
  }
  const image = variant?.image ?? detail.image ?? match.image;
  if (image) {
    try {
      await attachCandidates(
        product.id,
        [{ url: image, origin: "supplier_api", pageUrl: url }],
        { want: 3, signal: opts.signal },
      );
    } catch (err) {
      if (opts.signal?.aborted || isAbortError(err)) throw err;
    }
  }
  await opts.log(
    `CJ: $${unitPrice} · ${variant?.name ?? name}; ${best ? `доставка в США $${best.price}, ${best.daysMin ?? "?"}–${best.daysMax ?? "?"} дн. (${best.method})` : "доставка в США — нет данных"}`,
  );
  return { id: row.id, name: row.name, url, platform: "CJ" };
}

async function pageStep(
  product: { id: string },
  query: string,
  opts: SourcingOptions,
): Promise<SourcedSupplier[]> {
  const r = await tavilySearch(`${query} supplier price`, {
    domains: SUPPLIER_SITES,
    maxResults: 6,
  });
  const hits = r.results
    .map((h) => ({ ...h, price: priceFromText(`${h.title}\n${h.content}`) }))
    .sort((a, b) => Number(b.price !== null) - Number(a.price !== null))
    .slice(0, 3);
  const out: SourcedSupplier[] = [];
  await db.pricePoint.deleteMany({
    where: {
      productId: product.id,
      kind: "supplier",
      platform: { in: ["AliExpress", "Alibaba"] },
    },
  });
  for (const h of hits) {
    const platform = platformOf(h.url);
    const source = await db.source.create({
      data: {
        url: h.url,
        title: h.title,
        method: "search",
        status: "ok",
        dataType: "supplier_page",
        reliability: "unverified",
        excerpt: h.content.slice(0, 1500),
        retrievedAt: r.fetchedAt,
        taskId: opts.taskId,
        productId: product.id,
      },
    });
    const data = {
      name: `${platform} — ${h.title}`.slice(0, 120),
      url: h.url,
      productId: product.id,
      unitPrice: h.price,
      shippingCost: null,
      platform,
      priceBasis: h.price !== null ? "search_snippet" : null,
      priceNote:
        h.price !== null
          ? PAGE_PRICE_NOTE
          : "цены на странице нет — нет данных",
      priceCheckedAt: r.fetchedAt,
      reliability: "low",
      method: "search",
      sourceId: source.id,
      taskId: opts.taskId,
    };
    const existing = await db.supplier.findFirst({
      where: { productId: product.id, url: h.url },
    });
    const row = existing
      ? await db.supplier.update({ where: { id: existing.id }, data })
      : await db.supplier.create({ data });
    if (h.price !== null) {
      await db.pricePoint.create({
        data: {
          productId: product.id,
          kind: "supplier",
          amount: h.price,
          platform,
          label: h.title.slice(0, 200),
          url: h.url,
          basis: "search_snippet",
          note: PAGE_PRICE_NOTE,
          sourceId: source.id,
          taskId: opts.taskId,
          retrievedAt: r.fetchedAt,
        },
      });
    }
    out.push({ id: row.id, name: row.name, url: h.url, platform });
  }
  await opts.log(
    out.length
      ? `${hits.map((h) => `${platformOf(h.url)}: ${h.price !== null ? `$${h.price}` : "нет данных"}`).join(", ")} — ${PAGE_PRICE_NOTE}`
      : "AliExpress/Alibaba: подходящих предложений не найдено",
  );
  return out;
}

/** CJ → (if absent) AliExpress/Alibaba via Tavily. Errors of one step never hide the other. */
export async function sourceSuppliers(
  product: { id: string },
  query: string,
  opts: SourcingOptions,
): Promise<SourcedSupplier[]> {
  if (await cjConfigured()) {
    try {
      const cj = await cjStep(product, query, opts);
      if (cj) return [cj];
    } catch (err) {
      if (opts.signal?.aborted || isAbortError(err)) throw err;
      await opts.log(
        `CJ недоступен: ${err instanceof TaskError || err instanceof Error ? err.message : String(err)}`,
        "warn",
      );
    }
  } else {
    await opts.log(
      "CJ не подключён (Настройки → Поставщики) — ищу на AliExpress/Alibaba",
      "warn",
    );
  }
  if (!(await tavilyConfigured())) {
    await opts.log(
      "Поиск на AliExpress/Alibaba недоступен: нет ключа Tavily",
      "warn",
    );
    return [];
  }
  try {
    return await pageStep(product, query, opts);
  } catch (err) {
    if (opts.signal?.aborted || isAbortError(err)) throw err;
    await opts.log(
      `Поиск на AliExpress/Alibaba не удался: ${err instanceof Error ? err.message : String(err)}`,
      "warn",
    );
    return [];
  }
}
