"use client";

import { useSyncExternalStore } from "react";

/**
 * Returns `prev` wherever `next` holds the same data, so a polled snapshot
 * that did not change keeps every object identity it had: components
 * subscribed to an unchanged part (or memoised on it) do not re-render.
 */
export function replaceEqualDeep<T>(prev: T, next: T): T {
  if (Object.is(prev, next)) return prev;
  if (Array.isArray(prev) && Array.isArray(next)) {
    let same = prev.length === next.length;
    const out = next.map((v, i) => {
      const r = replaceEqualDeep(prev[i], v);
      if (r !== prev[i]) same = false;
      return r;
    });
    return (same ? prev : out) as T;
  }
  if (isPlain(prev) && isPlain(next)) {
    const pk = Object.keys(prev);
    const nk = Object.keys(next);
    let same = pk.length === nk.length;
    const out: Record<string, unknown> = {};
    for (const k of nk) {
      const r = replaceEqualDeep(prev[k], next[k]);
      out[k] = r;
      if (r !== prev[k] || !(k in prev)) same = false;
    }
    return (same ? prev : out) as T;
  }
  return next;
}

function isPlain(v: unknown): v is Record<string, unknown> {
  if (v === null || typeof v !== "object") return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

/** A small external store: one value, replaced with structural sharing. */
export interface Store<T> {
  get(): T;
  /**
   * The value it was created with: what the server rendered. Hydration reads
   * this, so a part of the page that hydrates late (behind Suspense) matches
   * the HTML even if newer data has already arrived; React then re-renders
   * it with the current value.
   */
  initial(): T;
  set(next: T): void;
  subscribe(listener: () => void): () => void;
}

export function createStore<T>(initial: T): Store<T> {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    initial: () => initial,
    set(next) {
      const shared = replaceEqualDeep(state, next);
      if (shared === state) return;
      state = shared;
      listeners.forEach((l) => l());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

/**
 * Subscribe to one slice of a store: the component re-renders only when the
 * selected value changes identity. Select primitives or parts of the state
 * (structural sharing keeps unchanged parts identical), never new objects.
 */
export function useStore<T, S>(store: Store<T>, selector: (state: T) => S): S {
  const read = () => selector(store.get());
  const server = () => selector(store.initial());
  return useSyncExternalStore(store.subscribe, read, server);
}
