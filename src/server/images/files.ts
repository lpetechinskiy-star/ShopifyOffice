import { createHash } from "node:crypto";
import path from "node:path";

/** Where product pictures live and how they are named and served. */
export const THUMB = 160;
export const LARGE = 800;

export function imagesDir(): string {
  return process.env.IMAGES_DIR ?? path.join(process.cwd(), "data", "images");
}

export function fileKeyFor(url: string): string {
  return createHash("sha1").update(url).digest("hex").slice(0, 20);
}

export const FILE_RE = /^[a-f0-9]{20}-(160|800)\.webp$/;

export function imagePath(
  key: string,
  size: typeof THUMB | typeof LARGE,
): string {
  return path.join(imagesDir(), `${key}-${size}.webp`);
}

/** Public URL of a stored file (served by /api/images/[file]). */
export function imageSrc(
  key: string,
  size: typeof THUMB | typeof LARGE,
): string {
  return `/api/images/${key}-${size}.webp`;
}
