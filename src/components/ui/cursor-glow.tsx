"use client";

import { useEffect, useRef } from "react";
import { cn } from "./shader-canvas-utils/cn";
import { useFinePointer, usePrefersReducedMotion } from "./shader-canvas-utils/motion";
import { subscribePointer } from "./shader-canvas-utils/pointer";

/**
 * A small, soft lime light that trails the cursor.
 *
 * One fixed element moved with transform/opacity only; React renders it once.
 * The animation loop runs only while the light is catching up or fading, then
 * stops until the pointer moves again, and never while the tab is hidden.
 * Not rendered on touch devices or under prefers-reduced-motion.
 */
export function CursorGlow({
  size = 260,
  /** time constant of the trailing, in ms: higher trails further behind */
  lag = 110,
  className,
}: {
  size?: number;
  lag?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const fine = useFinePointer();
  const enabled = fine && !reduced;

  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;

    const half = size / 2;
    let x = 0;
    let y = 0;
    let tx = 0;
    let ty = 0;
    let alpha = 0;
    let targetAlpha = 0;
    let placed = false;
    let raf = 0;
    let last = 0;

    const apply = () => {
      el.style.transform = `translate3d(${x - half}px, ${y - half}px, 0)`;
      el.style.opacity = alpha.toFixed(3);
    };

    const tick = (now: number) => {
      const dt = Math.min(now - last, 64);
      last = now;
      const k = 1 - Math.exp(-dt / lag);
      x += (tx - x) * k;
      y += (ty - y) * k;
      alpha += (targetAlpha - alpha) * (1 - Math.exp(-dt / 260));
      apply();
      const settled =
        Math.abs(tx - x) < 0.25 && Math.abs(ty - y) < 0.25 && Math.abs(targetAlpha - alpha) < 0.004;
      if (settled) {
        x = tx;
        y = ty;
        alpha = targetAlpha;
        apply();
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    const wake = () => {
      if (raf || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const unsubscribe = subscribePointer((p) => {
      tx = p.x;
      ty = p.y;
      if (!placed && p.known) {
        // appear where the cursor is instead of sliding in from a corner
        x = tx;
        y = ty;
        placed = true;
      }
      targetAlpha = p.inside ? 1 : 0;
      wake();
    });

    const onVisibility = () => {
      if (document.hidden) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      } else wake();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisibility);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [enabled, size, lag]);

  if (!enabled) return null;

  return (
    <div
      ref={ref}
      aria-hidden
      data-testid="cursor-glow"
      className={cn(
        "pointer-events-none fixed top-0 left-0 z-40 rounded-full opacity-0 mix-blend-screen will-change-transform select-none",
        className,
      )}
      style={{
        width: size,
        height: size,
        background:
          "radial-gradient(circle closest-side, color-mix(in oklch, var(--ambient-glow) 15%, transparent) 0%, color-mix(in oklch, var(--ambient-glow) 6%, transparent) 42%, color-mix(in oklch, var(--ambient-glow) 1.5%, transparent) 72%, transparent 100%)",
      }}
    />
  );
}
