"use client";

import Image from "next/image";
import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import { ChevronLeft, ChevronRight, Maximize2, X, ZoomIn, ZoomOut } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { GalleryImage } from "@/data/product";
import { useDialog, useScrollLock } from "@/lib/dialog";
import { useMounted } from "@/lib/use-media";
import { cn } from "@/lib/utils";

const SWIPE = 60;

function swipeDirection(info: PanInfo) {
  if (info.offset.x < -SWIPE || info.velocity.x < -500) return 1;
  if (info.offset.x > SWIPE || info.velocity.x > 500) return -1;
  return 0;
}

const slide = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 36 }),
  center: { opacity: 1, x: 0 },
  exit: (dir: number) => ({ opacity: 0, x: dir * -36 }),
};

/** Main image + thumbnails, swipe and arrows; tapping the image opens a fullscreen viewer with tap-to-zoom. */
export function ProductGallery({ images, label }: { images: GalleryImage[]; label: string }) {
  const [[index, dir], setState] = useState<[number, number]>([0, 0]);
  const [viewer, setViewer] = useState(false);
  const dragged = useRef(false);
  const count = images.length;

  const go = useCallback(
    (next: number) => setState(([cur]) => [((next % count) + count) % count, next > cur ? 1 : -1]),
    [count],
  );
  const step = useCallback((d: 1 | -1) => setState(([cur]) => [(cur + d + count) % count, d]), [count]);

  const image = images[index];

  return (
    <div role="region" aria-roledescription="carousel" aria-label={label} className="min-w-0">
      <div className="group relative aspect-square overflow-hidden rounded-[28px] bg-mist shadow-[var(--shadow-lift)] ring-1 ring-white/80">
        <AnimatePresence initial={false} custom={dir}>
          <motion.div
            key={image.src.src}
            custom={dir}
            variants={slide}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.25}
            onDragStart={() => (dragged.current = true)}
            onDragEnd={(_, info) => {
              const d = swipeDirection(info);
              if (d) step(d as 1 | -1);
              window.setTimeout(() => (dragged.current = false), 0);
            }}
            className="absolute inset-0 touch-pan-y"
          >
            <button
              type="button"
              className="absolute inset-0 cursor-zoom-in"
              aria-label={`Open image ${index + 1} of ${count} in fullscreen`}
              onClick={() => !dragged.current && setViewer(true)}
            >
              <Image
                src={image.src}
                alt={image.alt}
                fill
                sizes="(min-width: 1024px) 50vw, 100vw"
                quality={90}
                draggable={false}
                className="pointer-events-none object-cover"
              />
            </button>
          </motion.div>
        </AnimatePresence>

        <button
          type="button"
          onClick={() => setViewer(true)}
          aria-label="View fullscreen"
          className="absolute right-3 top-3 grid size-10 place-items-center rounded-full bg-white/80 text-teal shadow-[var(--shadow-soft)] backdrop-blur-sm transition hover:scale-105 hover:bg-white"
        >
          <Maximize2 className="size-4" strokeWidth={1.8} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => step(-1)}
          aria-label="Previous image"
          className="absolute left-3 top-1/2 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-teal shadow-[var(--shadow-soft)] backdrop-blur-sm transition hover:scale-105 hover:bg-white sm:grid"
        >
          <ChevronLeft className="size-5" strokeWidth={1.8} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => step(1)}
          aria-label="Next image"
          className="absolute right-3 top-1/2 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-teal shadow-[var(--shadow-soft)] backdrop-blur-sm transition hover:scale-105 hover:bg-white sm:grid"
        >
          <ChevronRight className="size-5" strokeWidth={1.8} aria-hidden="true" />
        </button>

        {/* indicators (phones) */}
        <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5 sm:hidden" aria-hidden="true">
          {images.map((img, i) => (
            <span key={img.src.src} className={cn("h-1.5 rounded-full transition-all duration-300", i === index ? "w-5 bg-teal" : "w-1.5 bg-teal/25")} />
          ))}
        </div>
        <p className="sr-only" aria-live="polite">
          Image {index + 1} of {count}: {image.alt}
        </p>
      </div>

      {/* thumbnails */}
      <ul className="mt-3 grid grid-cols-5 gap-2 sm:mt-4 sm:gap-3">
        {images.map((img, i) => (
          <li key={img.src.src}>
            <button
              type="button"
              onClick={() => go(i)}
              aria-label={`Show image ${i + 1}`}
              aria-current={i === index}
              className={cn(
                "relative block aspect-square w-full overflow-hidden rounded-[14px] bg-mist transition duration-300",
                i === index ? "ring-2 ring-teal ring-offset-2 ring-offset-[#e8f0e8]" : "opacity-75 hover:-translate-y-0.5 hover:opacity-100",
              )}
            >
              <Image src={img.src} alt="" fill sizes="120px" className="object-cover" />
            </button>
          </li>
        ))}
      </ul>

      <Lightbox open={viewer} onClose={() => setViewer(false)} images={images} index={index} onStep={step} />
    </div>
  );
}

function Lightbox({
  open,
  onClose,
  images,
  index,
  onStep,
}: {
  open: boolean;
  onClose: () => void;
  images: GalleryImage[];
  index: number;
  onStep: (d: 1 | -1) => void;
}) {
  useScrollLock(open);
  const ref = useDialog<HTMLDivElement>(open, onClose);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState({ x: 50, y: 50 });
  const dragged = useRef(false);
  const image = images[index];
  const mounted = useMounted();

  // A new image always starts un-zoomed.
  const [shown, setShown] = useState(index);
  if (shown !== index) {
    setShown(index);
    setZoom(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") onStep(1);
      else if (e.key === "ArrowLeft") onStep(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onStep]);

  const pointTo = (e: React.PointerEvent | React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    setOrigin({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };

  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          role="dialog"
          aria-modal="true"
          aria-label="Product images, fullscreen"
          tabIndex={-1}
          className="aura aura-product fixed inset-0 z-[70] flex flex-col"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          data-testid="lightbox"
        >
          <div className="flex h-16 shrink-0 items-center justify-between px-4 pt-[env(safe-area-inset-top)] md:px-6">
            <p className="font-mono text-sm tabular-nums text-muted" aria-live="polite">
              {index + 1} / {images.length}
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoom((z) => !z)}
                aria-label={zoom ? "Zoom out" : "Zoom in"}
                aria-pressed={zoom}
                className="grid size-11 place-items-center rounded-full hover:bg-white/70"
              >
                {zoom ? <ZoomOut className="size-5" strokeWidth={1.7} aria-hidden="true" /> : <ZoomIn className="size-5" strokeWidth={1.7} aria-hidden="true" />}
              </button>
              <button type="button" onClick={onClose} aria-label="Close fullscreen" data-autofocus className="grid size-11 place-items-center rounded-full hover:bg-white/70">
                <X className="size-6" strokeWidth={1.6} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="relative min-h-0 flex-1 overflow-hidden">
            <AnimatePresence initial={false}>
              <motion.div
                key={image.src.src}
                className={cn("absolute inset-0", zoom ? "cursor-zoom-out touch-none" : "cursor-zoom-in touch-pan-y")}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                drag={zoom ? false : "x"}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.3}
                onDragStart={() => (dragged.current = true)}
                onDragEnd={(_, info) => {
                  const d = swipeDirection(info);
                  if (d) onStep(d as 1 | -1);
                  window.setTimeout(() => (dragged.current = false), 0);
                }}
                onClick={(e) => {
                  if (dragged.current) return;
                  pointTo(e);
                  setZoom((z) => !z);
                }}
                onPointerMove={(e) => zoom && pointTo(e)}
                data-testid="lightbox-stage"
              >
                <div
                  className="absolute inset-0 transition-transform duration-300 ease-out"
                  style={{ transform: zoom ? "scale(2.2)" : "scale(1)", transformOrigin: `${origin.x}% ${origin.y}%` }}
                >
                  <Image src={image.src} alt={image.alt} fill sizes="100vw" quality={90} draggable={false} className="pointer-events-none object-contain" />
                </div>
              </motion.div>
            </AnimatePresence>
            <button
              type="button"
              onClick={() => onStep(-1)}
              aria-label="Previous image"
              className="absolute left-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white text-teal shadow-[var(--shadow-soft)] md:left-6"
            >
              <ChevronLeft className="size-5" strokeWidth={1.8} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onStep(1)}
              aria-label="Next image"
              className="absolute right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white text-teal shadow-[var(--shadow-soft)] md:right-6"
            >
              <ChevronRight className="size-5" strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>

          <div className="flex shrink-0 justify-center gap-1.5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4" aria-hidden="true">
            {images.map((img, i) => (
              <span key={img.src.src} className={cn("h-1.5 rounded-full transition-all duration-300", i === index ? "w-6 bg-teal" : "w-1.5 bg-teal/20")} />
            ))}
          </div>
          <p className="sr-only">Tap the image to zoom. Swipe or use the arrow keys to move between images.</p>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
