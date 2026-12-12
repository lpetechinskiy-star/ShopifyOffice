import type { ImageCandidate } from "@/server/images/candidates";
/**
 * Deterministic extraction of structured product data from HTML.
 * Prices and ratings are taken ONLY from machine-readable markup
 * (schema.org JSON-LD, Open Graph product tags) — never guessed from text.
 */
export interface ExtractedOffer {
  price: number | null;
  currency: string | null;
}

export interface ExtractedProduct {
  name: string | null;
  description: string | null;
  image: string | null;
  brand: string | null;
  offer: ExtractedOffer | null;
  rating: number | null;
  reviewCount: number | null;
  reviews: string[];
}

export interface PageExtraction {
  title: string | null;
  metaDescription: string | null;
  ogImage: string | null;
  twitterImage?: string | null;
  /** Ordered product picture candidates (filled by the browser) */
  images?: ImageCandidate[];
  products: ExtractedProduct[];
  /** Open Graph product:price, if present */
  metaPrice: ExtractedOffer | null;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
}

function metaContent(html: string, attr: "name" | "property", key: string): string | null {
  const re = new RegExp(`<meta[^>]+${attr}=["']${key.replace(/[:.]/g, "\\$&")}["'][^>]*>`, "i");
  const tag = re.exec(html)?.[0];
  if (!tag) return null;
  const content = /content=["']([^"']*)["']/i.exec(tag)?.[1];
  return content ? decodeEntities(content).trim() : null;
}

export function toNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const cleaned = value.replace(/[^\d.,-]/g, "").replace(/,(?=\d{3}\b)/g, "").replace(",", ".");
    const n = Number(cleaned);
    return cleaned !== "" && Number.isFinite(n) ? n : null;
  }
  return null;
}

function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : v === undefined || v === null ? [] : [v];
}

function str(v: unknown): string | null {
  if (typeof v === "string") return decodeEntities(v).trim() || null;
  if (v && typeof v === "object" && "name" in v) return str((v as { name: unknown }).name);
  return null;
}

function hasType(node: Record<string, unknown>, type: string): boolean {
  return asArray(node["@type"]).some((t) => typeof t === "string" && t.toLowerCase() === type.toLowerCase());
}

function collectNodes(data: unknown, out: Record<string, unknown>[]) {
  for (const item of asArray(data)) {
    if (!item || typeof item !== "object") continue;
    const node = item as Record<string, unknown>;
    out.push(node);
    if (node["@graph"]) collectNodes(node["@graph"], out);
  }
}

function parseOffer(offers: unknown): ExtractedOffer | null {
  for (const o of asArray(offers)) {
    if (!o || typeof o !== "object") continue;
    const offer = o as Record<string, unknown>;
    const price = toNumber(offer.price ?? offer.lowPrice ?? (offer.priceSpecification as Record<string, unknown> | undefined)?.price);
    if (price !== null) {
      return { price, currency: str(offer.priceCurrency) ?? null };
    }
  }
  return null;
}

export function extractFromHtml(html: string): PageExtraction {
  const nodes: Record<string, unknown>[] = [];
  const scriptRe = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (const m of html.matchAll(scriptRe)) {
    try {
      collectNodes(JSON.parse(m[1].trim()), nodes);
    } catch {
      // Malformed JSON-LD is common; skip it.
    }
  }
  const products: ExtractedProduct[] = nodes
    .filter((n) => hasType(n, "Product"))
    .map((n) => {
      const rating = n.aggregateRating as Record<string, unknown> | undefined;
      return {
        name: str(n.name),
        description: str(n.description)?.slice(0, 600) ?? null,
        image: str(asArray(n.image)[0]) ?? (typeof asArray(n.image)[0] === "object" ? str((asArray(n.image)[0] as Record<string, unknown>).url) : null),
        brand: str(n.brand),
        offer: parseOffer(n.offers),
        rating: rating ? toNumber(rating.ratingValue) : null,
        reviewCount: rating ? toNumber(rating.reviewCount ?? rating.ratingCount) : null,
        reviews: asArray(n.review)
          .map((r) => (r && typeof r === "object" ? str((r as Record<string, unknown>).reviewBody) : null))
          .filter((r): r is string => Boolean(r))
          .slice(0, 5)
          .map((r) => r.slice(0, 300)),
      };
    });

  const metaAmount = toNumber(metaContent(html, "property", "product:price:amount") ?? metaContent(html, "property", "og:price:amount"));
  const title = decodeEntities(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() ?? "") || null;
  return {
    title: metaContent(html, "property", "og:title") ?? title,
    metaDescription: metaContent(html, "name", "description") ?? metaContent(html, "property", "og:description"),
    ogImage: metaContent(html, "property", "og:image") ?? metaContent(html, "name", "og:image"),
    twitterImage:
      metaContent(html, "name", "twitter:image") ??
      metaContent(html, "property", "twitter:image") ??
      metaContent(html, "name", "twitter:image:src"),
    products,
    metaPrice:
      metaAmount !== null
        ? { price: metaAmount, currency: metaContent(html, "property", "product:price:currency") ?? metaContent(html, "property", "og:price:currency") }
        : null,
  };
}

/** Heuristic detection of pages we must not try to get around. */
export function detectAccessBarrier(text: string, status: number | null): string | null {
  if (status === 401) return "Требуется авторизация";
  if (status === 403) return "Доступ запрещён сайтом (HTTP 403)";
  if (status === 429) return "Сайт ограничил частоту запросов (HTTP 429)";
  const t = text.slice(0, 5000).toLowerCase();
  if (/captcha|are you a robot|verify you are human|unusual traffic|подтвердите, что вы не робот/.test(t)) {
    return "Сайт показал CAPTCHA — обход не выполняется";
  }
  if (/sign in to continue|please log in|войдите, чтобы продолжить/.test(t)) return "Страница требует входа в аккаунт";
  return null;
}
