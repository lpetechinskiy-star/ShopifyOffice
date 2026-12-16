"use client";

import { MotionConfig } from "framer-motion";

import { CartProvider } from "@/lib/cart";
import { SelectionProvider } from "@/lib/selection";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <CartProvider>
        <SelectionProvider>{children}</SelectionProvider>
      </CartProvider>
    </MotionConfig>
  );
}
