"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from "react";

import { getVariant, product } from "@/data/product";
import { clamp } from "./utils";

export type CartLine = { variantId: string; quantity: number };

type State = { lines: CartLine[]; hydrated: boolean };

type Action =
  | { type: "hydrate"; lines: CartLine[] }
  | { type: "add"; variantId: string; quantity: number }
  | { type: "setQty"; variantId: string; quantity: number }
  | { type: "remove"; variantId: string }
  | { type: "clear" };

const STORAGE_KEY = "purel.cart.v1";
const MAX = product.maxQuantity;

/** Drops unknown variants and out-of-range quantities (stored data may be stale or edited). */
export function sanitize(raw: unknown): CartLine[] {
  if (!Array.isArray(raw)) return [];
  const out: CartLine[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const { variantId, quantity } = item as Record<string, unknown>;
    if (typeof variantId !== "string" || !getVariant(variantId)) continue;
    const q = Math.floor(Number(quantity));
    if (!Number.isFinite(q) || q < 1) continue;
    if (out.some((l) => l.variantId === variantId)) continue;
    out.push({ variantId, quantity: clamp(q, 1, MAX) });
  }
  return out;
}

export function cartReducer(state: State, action: Action): State {
  switch (action.type) {
    case "hydrate":
      return { lines: action.lines, hydrated: true };
    case "add": {
      const existing = state.lines.find((l) => l.variantId === action.variantId);
      if (existing) {
        return {
          ...state,
          lines: state.lines.map((l) =>
            l.variantId === action.variantId ? { ...l, quantity: clamp(l.quantity + action.quantity, 1, MAX) } : l,
          ),
        };
      }
      return { ...state, lines: [...state.lines, { variantId: action.variantId, quantity: clamp(action.quantity, 1, MAX) }] };
    }
    case "setQty":
      return {
        ...state,
        lines: state.lines.map((l) => (l.variantId === action.variantId ? { ...l, quantity: clamp(action.quantity, 1, MAX) } : l)),
      };
    case "remove":
      return { ...state, lines: state.lines.filter((l) => l.variantId !== action.variantId) };
    case "clear":
      return { ...state, lines: [] };
  }
}

type CartContextValue = {
  lines: CartLine[];
  /** false until the saved cart has been read from localStorage. */
  hydrated: boolean;
  count: number;
  subtotalCents: number;
  add: (variantId: string, quantity?: number) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
  isOpen: boolean;
  open: () => void;
  close: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, { lines: [], hydrated: false });
  const [isOpen, setOpen] = useState(false);
  const skipWrite = useRef(true);

  // Read the saved cart once, after mount (keeps server and client HTML identical).
  useEffect(() => {
    let lines: CartLine[] = [];
    try {
      lines = sanitize(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]"));
    } catch {
      lines = [];
    }
    dispatch({ type: "hydrate", lines });
  }, []);

  useEffect(() => {
    if (!state.hydrated) return;
    if (skipWrite.current) {
      skipWrite.current = false;
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.lines));
    } catch {
      // storage full or disabled: the cart still works for this visit
    }
  }, [state]);

  // Keep several open tabs in step.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      try {
        dispatch({ type: "hydrate", lines: sanitize(JSON.parse(e.newValue ?? "[]")) });
        skipWrite.current = true;
      } catch {
        /* ignore malformed */
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const add = useCallback((variantId: string, quantity = 1) => dispatch({ type: "add", variantId, quantity }), []);
  const setQuantity = useCallback((variantId: string, quantity: number) => dispatch({ type: "setQty", variantId, quantity }), []);
  const remove = useCallback((variantId: string) => dispatch({ type: "remove", variantId }), []);
  const clear = useCallback(() => dispatch({ type: "clear" }), []);
  const open = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);

  const value = useMemo<CartContextValue>(() => {
    const count = state.lines.reduce((n, l) => n + l.quantity, 0);
    const subtotalCents = state.lines.reduce((sum, l) => sum + (getVariant(l.variantId)?.priceCents ?? 0) * l.quantity, 0);
    return { lines: state.lines, hydrated: state.hydrated, count, subtotalCents, add, setQuantity, remove, clear, isOpen, open, close };
  }, [state, isOpen, add, setQuantity, remove, clear, open, close]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
