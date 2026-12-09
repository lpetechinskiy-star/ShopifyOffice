"use client";

import { useEffect, useRef } from "react";
import { animate, useReducedMotion } from "framer-motion";
import { duration, ease } from "@/lib/motion";

const defaultFormat = (v: number) => Math.round(v).toLocaleString("ru-RU");

/**
 * Counts from the previous value to the new one. The server-rendered text
 * is already the final value, so nothing flashes and tests read real data.
 */
export function AnimatedNumber({
  value,
  format = defaultFormat,
  className,
}: {
  value: number;
  format?: (v: number) => string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = prev.current;
    prev.current = value;
    if (reduce || from === value) {
      el.textContent = format(value);
      return;
    }
    const controls = animate(from, value, {
      duration: duration.slow,
      ease: ease.out,
      onUpdate: (v) => {
        el.textContent = format(v);
      },
    });
    return () => controls.stop();
  }, [value, reduce, format]);

  return (
    <span ref={ref} className={className}>
      {format(value)}
    </span>
  );
}
