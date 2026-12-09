"use client";

import { useSyncExternalStore } from "react";
import { useReducedMotion } from "framer-motion";

/**
 * `prefers-reduced-motion`, as a plain boolean. Built on framer-motion's hook,
 * which the rest of the app already uses, so every animation in the product
 * reads the same signal.
 */
export function usePrefersReducedMotion(): boolean {
  return useReducedMotion() ?? false;
}

const FINE_POINTER = "(hover: hover) and (pointer: fine)";

function subscribeFinePointer(onChange: () => void) {
  const mq = window.matchMedia(FINE_POINTER);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** True on devices with a mouse or trackpad; false on touch-only screens and on the server. */
export function useFinePointer(): boolean {
  return useSyncExternalStore(
    subscribeFinePointer,
    () => window.matchMedia(FINE_POINTER).matches,
    () => false,
  );
}
