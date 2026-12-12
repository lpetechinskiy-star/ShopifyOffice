import { LARGE, THUMB, imageSrc } from "@/server/images/files";

/** Stored product pictures as the pages use them (local files only). */
export interface ProductPicture {
  id: string;
  thumb: string;
  large: string;
  width: number;
  height: number;
  /** page the picture was found on, and its domain for the caption */
  pageUrl: string | null;
  host: string | null;
}

export const FIRST_IMAGE = {
  orderBy: { position: "asc" as const },
  take: 1,
  select: { fileKey: true },
};

export function thumbOf(
  images: { fileKey: string }[] | undefined,
): string | null {
  const first = images?.[0];
  return first ? imageSrc(first.fileKey, THUMB) : null;
}

function hostOf(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export function toPicture(i: {
  id: string;
  fileKey: string;
  width: number;
  height: number;
  url: string;
  pageUrl: string | null;
}): ProductPicture {
  const page = i.pageUrl ?? i.url;
  return {
    id: i.id,
    thumb: imageSrc(i.fileKey, THUMB),
    large: imageSrc(i.fileKey, LARGE),
    width: i.width,
    height: i.height,
    pageUrl: page,
    host: hostOf(page),
  };
}
