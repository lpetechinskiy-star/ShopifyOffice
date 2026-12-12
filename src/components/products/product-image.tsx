"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ExternalLink, X } from "lucide-react";
import type { ProductPicture } from "@/lib/data/images";
import { cn } from "@/lib/utils";

/**
 * A stored product picture that fades in once loaded. The box has its size
 * before the file arrives, so nothing on the page moves.
 */
function FadeImg({
  src,
  alt,
  className,
  width,
  height,
  eager,
}: {
  src: string;
  alt: string;
  className?: string;
  width: number;
  height: number;
  eager?: boolean;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    // a cached file can finish before hydration, when onLoad has no listener yet
    if (ref.current?.complete && ref.current.naturalWidth > 0) setLoaded(true);
  }, [src]);
  return (
    // Local webp from /api/images: already sized, so next/image adds nothing here.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onLoad={() => setLoaded(true)}
      className={cn(
        "transition-opacity duration-300 ease-out motion-reduce:transition-none",
        loaded ? "opacity-100" : "opacity-0",
        className,
      )}
    />
  );
}

/** Square 44 px preview (or the given icon when the product has no picture). */
export function ProductThumb({
  src,
  alt = "",
  fallback,
  size = 44,
  className,
}: {
  src: string | null;
  alt?: string;
  fallback: ReactNode;
  size?: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted",
        className,
      )}
      style={{ width: size, height: size }}
      data-testid={src ? "product-thumb" : "product-thumb-empty"}
    >
      {src ? (
        <FadeImg
          src={src}
          alt={alt}
          width={size}
          height={size}
          className="size-full object-cover"
        />
      ) : (
        fallback
      )}
    </div>
  );
}

/** Large picture, up to 4 thumbnails, click to enlarge, and the source domain. */
export function ProductGallery({
  pictures,
  name,
}: {
  pictures: ProductPicture[];
  name: string;
}) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const current = pictures[Math.min(index, pictures.length - 1)];

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoom(false);
      if (e.key === "ArrowRight") setIndex((i) => (i + 1) % pictures.length);
      if (e.key === "ArrowLeft")
        setIndex((i) => (i - 1 + pictures.length) % pictures.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoom, pictures.length]);

  if (!current) return null;
  return (
    <div className="space-y-2" data-testid="product-gallery">
      <button
        type="button"
        onClick={() => setZoom(true)}
        className="relative block aspect-square w-full cursor-zoom-in overflow-hidden rounded-xl border bg-white/95"
        aria-label="Увеличить картинку"
      >
        <FadeImg
          key={current.id}
          src={current.large}
          alt={name}
          width={800}
          height={800}
          eager
          className="absolute inset-0 size-full object-contain"
        />
      </button>
      {pictures.length > 1 && (
        <div className="flex gap-2" data-testid="gallery-thumbs">
          {pictures.slice(0, 4).map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Картинка ${i + 1}`}
              aria-pressed={i === index}
              className={cn(
                "size-14 overflow-hidden rounded-lg border bg-muted transition-[box-shadow,opacity] hover:opacity-100",
                i === index ? "ring-2 ring-brand" : "opacity-70",
              )}
            >
              <FadeImg
                src={p.thumb}
                alt=""
                width={56}
                height={56}
                className="size-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
      {current.host && current.pageUrl && (
        <p
          className="text-[12px] text-muted-foreground"
          data-testid="gallery-source"
        >
          Источник:{" "}
          <a
            href={current.pageUrl}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex items-center gap-1 underline-offset-2 hover:text-foreground hover:underline"
          >
            {current.host}
            <ExternalLink className="size-3" />
          </a>
        </p>
      )}
      {zoom && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={name}
          onClick={() => setZoom(false)}
          className="fixed inset-0 z-50 flex animate-in items-center justify-center bg-black/80 p-6 fade-in-0 duration-200"
        >
          <button
            type="button"
            onClick={() => setZoom(false)}
            aria-label="Закрыть"
            className="absolute top-4 right-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
          >
            <X className="size-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={current.large}
            alt={name}
            width={
              current.width >= current.height
                ? 800
                : Math.round((800 * current.width) / current.height)
            }
            height={
              current.height >= current.width
                ? 800
                : Math.round((800 * current.height) / current.width)
            }
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] w-auto max-w-[92vw] rounded-lg bg-white object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
