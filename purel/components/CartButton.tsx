"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ShoppingBag } from "lucide-react";

import { useCart } from "@/lib/cart";

export function CartButton() {
  const { count, hydrated, open } = useCart();
  const label = hydrated && count > 0 ? `Open bag, ${count} ${count === 1 ? "item" : "items"}` : "Open bag";
  return (
    <button
      type="button"
      onClick={open}
      aria-label={label}
      data-testid="cart-button"
      className="relative grid size-11 place-items-center rounded-full text-ink transition-colors hover:bg-white/60 hover:text-teal"
    >
      <ShoppingBag className="size-[21px]" strokeWidth={1.6} aria-hidden="true" />
      <AnimatePresence>
        {hydrated && count > 0 && (
          <motion.span
            key={count}
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.4, opacity: 0 }}
            transition={{ type: "spring", stiffness: 520, damping: 26 }}
            data-testid="cart-count"
            className="absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-coral px-1 text-[0.6875rem] font-semibold leading-none text-ink tabular-nums"
          >
            {count}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
