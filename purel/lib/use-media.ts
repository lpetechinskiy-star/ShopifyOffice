"use client";

import { useSyncExternalStore } from "react";

/** Subscribes to a media query. Returns `fallback` during server rendering. */
export function useMedia(query: string, fallback = false) {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => fallback,
  );
}

const noop = () => () => {};

/** false during server rendering and hydration, true afterwards (for portals). */
export function useMounted() {
  return useSyncExternalStore(noop, () => true, () => false);
}
