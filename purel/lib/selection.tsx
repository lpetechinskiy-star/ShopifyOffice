"use client";

import { createContext, useContext, useMemo, useState } from "react";

import { defaultVariant, getVariant, type Variant } from "@/data/product";

type Selection = { variant: Variant; setVariantId: (id: string) => void };

const SelectionContext = createContext<Selection | null>(null);

/** The finish the shopper has picked — shared by the gallery, purchase card and sticky bar. */
export function SelectionProvider({ children }: { children: React.ReactNode }) {
  const [id, setVariantId] = useState(defaultVariant.id);
  const value = useMemo(() => ({ variant: getVariant(id) ?? defaultVariant, setVariantId }), [id]);
  return <SelectionContext.Provider value={value}>{children}</SelectionContext.Provider>;
}

export function useSelection() {
  const ctx = useContext(SelectionContext);
  if (!ctx) throw new Error("useSelection must be used inside <SelectionProvider>");
  return ctx;
}
