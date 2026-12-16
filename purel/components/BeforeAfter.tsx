"use client";

import Image, { type StaticImageData } from "next/image";
import { MoveHorizontal } from "lucide-react";
import { useCallback, useRef, useState } from "react";

import { clamp } from "@/lib/utils";

/**
 * Before/after comparison. Drag anywhere horizontally (vertical swipes still
 * scroll the page), or focus the handle and use the arrow keys.
 */
export function BeforeAfter({
  before,
  after,
  beforeAlt,
  afterAlt,
}: {
  before: StaticImageData;
  after: StaticImageData;
  beforeAlt: string;
  afterAlt: string;
}) {
  const [pos, setPos] = useState(50);
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const fromEvent = useCallback((clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    setPos(clamp(((clientX - r.left) / r.width) * 100, 0, 100));
  }, []);

  return (
    <div
      ref={box}
      className="relative aspect-[4/3] touch-pan-y select-none overflow-hidden rounded-[22px] bg-sky"
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        fromEvent(e.clientX);
      }}
      onPointerMove={(e) => dragging.current && fromEvent(e.clientX)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      <Image src={after} alt={afterAlt} fill sizes="(min-width: 1024px) 56vw, 100vw" className="object-cover" draggable={false} />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <Image src={before} alt={beforeAlt} fill sizes="(min-width: 1024px) 56vw, 100vw" className="object-cover" draggable={false} />
      </div>
      <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-white/85 px-3 py-1 text-xs font-medium text-ink-soft backdrop-blur-sm">
        Before
      </span>
      <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-teal/90 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm">
        After
      </span>
      <div className="pointer-events-none absolute inset-y-0 w-px bg-white shadow-[0_0_0_0.5px_rgb(32_39_44/0.15)]" style={{ left: `${pos}%` }} />
      <button
        type="button"
        role="slider"
        aria-label="Compare before and after"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pos)}
        aria-valuetext={`${Math.round(pos)}% showing before`}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 10 : 4;
          if (e.key === "ArrowLeft" || e.key === "ArrowDown") setPos((p) => clamp(p - step, 0, 100));
          else if (e.key === "ArrowRight" || e.key === "ArrowUp") setPos((p) => clamp(p + step, 0, 100));
          else if (e.key === "Home") setPos(0);
          else if (e.key === "End") setPos(100);
          else return;
          e.preventDefault();
        }}
        className="absolute top-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-teal shadow-[var(--shadow-lift)] ring-4 ring-white/40 transition-transform hover:scale-105 active:scale-95"
        style={{ left: `${pos}%` }}
      >
        <MoveHorizontal className="size-5" strokeWidth={1.7} aria-hidden="true" />
      </button>
    </div>
  );
}
