/**
 * Which picture on a public page shows the product. Order of trust:
 * og:image → twitter:image → schema.org Product image → the largest product
 * picture in the page itself. Logos, icons, sprites and pictures declared
 * smaller than 200 px are skipped. Nothing here is generated.
 */
export type ImageOrigin =
  | "og_image"
  | "twitter_image"
  | "product_markup"
  | "page_image"
  | "image_search"
  | "supplier_api";

export interface ImageCandidate {
  url: string;
  origin: ImageOrigin;
  pageUrl: string | null;
}

/** An <img> as the page declares it (pictures themselves are not loaded). */
export interface PageImage {
  src: string;
  /** declared width (attribute or the largest srcset descriptor), 0 = unknown */
  width: number;
  /** declared height, 0 = unknown */
  height: number;
  /** rendered area in CSS px², 0 = unknown */
  area: number;
  alt: string;
}

export const MIN_IMAGE_SIDE = 200;
const MAX_PAGE_IMAGES = 3;
const JUNK =
  /(logo|icon|sprite|favicon|avatar|badge|payment|flag|placeholder|spinner|loader|pixel|tracking|banner-ad|rating|stars?[-_.])/i;

export function absoluteImageUrl(
  src: string | null | undefined,
  base: string | null,
): string | null {
  if (!src) return null;
  const s = src.trim();
  if (!s || s.startsWith("data:") || s.startsWith("blob:")) return null;
  try {
    const url = base ? new URL(s, base) : new URL(s);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (/\.svg(\?|$)/i.test(url.pathname)) return null;
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}

export function pageImageCandidates(
  page: {
    ogImage?: string | null;
    twitterImage?: string | null;
    productImages?: (string | null)[];
    pageImages?: PageImage[];
  },
  pageUrl: string | null,
): ImageCandidate[] {
  const out: ImageCandidate[] = [];
  const seen = new Set<string>();
  const add = (src: string | null | undefined, origin: ImageOrigin) => {
    const url = absoluteImageUrl(src, pageUrl);
    if (!url || seen.has(url) || JUNK.test(url)) return;
    seen.add(url);
    out.push({ url, origin, pageUrl });
  };
  add(page.ogImage, "og_image");
  add(page.twitterImage, "twitter_image");
  for (const p of page.productImages ?? []) add(p, "product_markup");
  const sized = (page.pageImages ?? [])
    .filter((i) => !JUNK.test(i.alt) && !JUNK.test(i.src))
    .filter(
      (i) =>
        !(i.width > 0 && i.width < MIN_IMAGE_SIDE) &&
        !(i.height > 0 && i.height < MIN_IMAGE_SIDE),
    )
    .map((i) => ({
      ...i,
      score: Math.max(i.area, i.width * (i.height || i.width)),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_PAGE_IMAGES);
  for (const i of sized) add(i.src, "page_image");
  return out;
}
