import fs from "node:fs/promises";
import { db } from "@/lib/db";
import { BOT_NAME, getRobots, isAllowed } from "@/server/research/robots";
import { normalizeUrl, politeDelay } from "@/server/research/browser";
import { getSettings } from "@/server/settings";
import {
  MIN_IMAGE_SIDE,
  type ImageCandidate,
} from "@/server/images/candidates";
import {
  LARGE,
  THUMB,
  fileKeyFor,
  imagePath,
  imagesDir,
} from "@/server/images/files";

/**
 * Product pictures on disk: each one is downloaded once (robots.txt and the
 * per-host delay respected), checked, and stored as two webp files in
 * data/images: a 160 px square preview and an 800 px large picture. The
 * database keeps the file key, the picture URL and the page it came from.
 */
/** the gallery shows a large picture and up to 4 thumbnails */
export const MAX_IMAGES_PER_PRODUCT = 4;
const MAX_BYTES = 10 * 1024 * 1024;

export class ImageSkip extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImageSkip";
  }
}

async function exists(file: string): Promise<boolean> {
  return fs
    .access(file)
    .then(() => true)
    .catch(() => false);
}

/** Converts raw bytes into the two webp files. Too small or broken → ImageSkip. */
export async function storeImageBytes(
  key: string,
  bytes: Buffer,
): Promise<{ width: number; height: number }> {
  const sharp = (await import("sharp")).default;
  let meta: { width?: number; height?: number; format?: string };
  try {
    meta = await sharp(bytes, { limitInputPixels: 50_000_000 }).metadata();
  } catch {
    throw new ImageSkip("файл не является картинкой или повреждён");
  }
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  if (meta.format === "svg")
    throw new ImageSkip("векторный логотип или иконка");
  if (Math.min(width, height) < MIN_IMAGE_SIDE)
    throw new ImageSkip(`слишком маленькая (${width}×${height})`);
  await fs.mkdir(imagesDir(), { recursive: true });
  try {
    const base = () => sharp(bytes, { limitInputPixels: 50_000_000 }).rotate();
    await base()
      .resize(LARGE, LARGE, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toFile(imagePath(key, LARGE));
    await base()
      .resize(THUMB, THUMB, { fit: "cover", position: "attention" })
      .webp({ quality: 78 })
      .toFile(imagePath(key, THUMB));
  } catch {
    await Promise.all([
      fs.rm(imagePath(key, LARGE), { force: true }),
      fs.rm(imagePath(key, THUMB), { force: true }),
    ]);
    throw new ImageSkip("не удалось перекодировать картинку");
  }
  return { width, height };
}

/** Downloads one picture politely; returns its bytes. */
async function download(rawUrl: string, signal?: AbortSignal): Promise<Buffer> {
  const url = normalizeUrl(rawUrl);
  if (!url) throw new ImageSkip("некорректный или локальный адрес");
  const ua = `Mozilla/5.0 ${BOT_NAME}/0.2 (local research assistant; respects robots.txt)`;
  const robots = await getRobots(url.origin, ua);
  if (!isAllowed(robots, url.pathname + url.search))
    throw new ImageSkip("robots.txt запрещает загрузку");
  const browser = await getSettings("browser");
  await politeDelay(
    url.host,
    Math.max(browser.perHostDelayMs, (robots.crawlDelaySec ?? 0) * 1000),
    signal,
  );
  let res: Response;
  try {
    res = await fetch(url, {
      headers: {
        "User-Agent": ua,
        Accept: "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8",
      },
      redirect: "follow",
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(20_000)])
        : AbortSignal.timeout(20_000),
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ImageSkip(
      `нет ответа (${err instanceof Error ? err.message : String(err)})`,
    );
  }
  if (res.status === 401 || res.status === 403 || res.status === 429)
    throw new ImageSkip(`доступ ограничен сайтом (HTTP ${res.status})`);
  if (!res.ok) throw new ImageSkip(`HTTP ${res.status}`);
  const type = res.headers.get("content-type") ?? "";
  if (!type.startsWith("image/"))
    throw new ImageSkip(`не картинка (${type || "тип не указан"})`);
  if (Number(res.headers.get("content-length") ?? 0) > MAX_BYTES)
    throw new ImageSkip("слишком большой файл");
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > MAX_BYTES) throw new ImageSkip("слишком большой файл");
  return bytes;
}

export type AttachResult = "added" | "known" | "full" | { skipped: string };

/**
 * Adds one candidate to a product. A picture already stored (for this or any
 * product) is never downloaded again.
 */
export async function attachImage(
  productId: string,
  candidate: ImageCandidate,
  signal?: AbortSignal,
  fetchBytes: (url: string, signal?: AbortSignal) => Promise<Buffer> = download,
): Promise<AttachResult> {
  if (
    await db.productImage.findUnique({
      where: { productId_url: { productId, url: candidate.url } },
    })
  )
    return "known";
  const count = await db.productImage.count({ where: { productId } });
  if (count >= MAX_IMAGES_PER_PRODUCT) return "full";
  const key = fileKeyFor(candidate.url);
  let size = await db.productImage.findFirst({
    where: { url: candidate.url },
    select: { width: true, height: true },
  });
  if (
    !size ||
    !(await exists(imagePath(key, THUMB))) ||
    !(await exists(imagePath(key, LARGE)))
  ) {
    try {
      size = await storeImageBytes(
        key,
        await fetchBytes(candidate.url, signal),
      );
    } catch (err) {
      if (err instanceof ImageSkip) return { skipped: err.message };
      throw err;
    }
  }
  await db.productImage.create({
    data: {
      productId,
      fileKey: key,
      url: candidate.url,
      pageUrl: candidate.pageUrl,
      origin: candidate.origin,
      width: size.width,
      height: size.height,
      position: count,
    },
  });
  return "added";
}

/** Tries candidates in order until the product has `want` pictures. */
export async function attachCandidates(
  productId: string,
  candidates: ImageCandidate[],
  opts: {
    want?: number;
    signal?: AbortSignal;
    log?: (m: string) => Promise<void>;
    fetchBytes?: (url: string, signal?: AbortSignal) => Promise<Buffer>;
  } = {},
): Promise<number> {
  const want = Math.min(
    opts.want ?? MAX_IMAGES_PER_PRODUCT,
    MAX_IMAGES_PER_PRODUCT,
  );
  let added = 0;
  for (const c of candidates) {
    if (opts.signal?.aborted) break;
    if ((await db.productImage.count({ where: { productId } })) >= want) break;
    const r = await attachImage(productId, c, opts.signal, opts.fetchBytes);
    if (r === "added") added++;
    else if (r === "full") break;
    else if (typeof r === "object")
      await opts.log?.(`Картинка пропущена (${r.skipped}): ${c.url}`);
  }
  return added;
}
