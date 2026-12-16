"use client";

import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";

import { product } from "@/data/product";
import { useCart } from "@/lib/cart";
import { useSelection } from "@/lib/selection";
import { formatPrice } from "@/lib/utils";

/**
 * Phone-only purchase bar. Appears once the hero has scrolled away and hides
 * again while the purchase section itself is on screen (or the bag is open).
 */
export function StickyAddToCart() {
  const { variant } = useSelection();
  const { add, open, isOpen, lines } = useCart();
  const [heroVisible, setHeroVisible] = useState(true);
  const [productVisible, setProductVisible] = useState(false);

  useEffect(() => {
    const hero = document.getElementById("hero");
    const productEl = document.getElementById("product");
    if (!hero || !productEl) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.target === hero) setHeroVisible(e.isIntersecting);
          if (e.target === productEl) setProductVisible(e.isIntersecting);
        }
      },
      { threshold: 0, rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(hero);
    io.observe(productEl);
    return () => io.disconnect();
  }, []);

  const inCart = lines.find((l) => l.variantId === variant.id)?.quantity ?? 0;
  const full = inCart >= product.maxQuantity;
  const show = !heroVisible && !productVisible && !isOpen;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(12px,env(safe-area-inset-bottom))] md:hidden"
          initial={{ y: "120%" }}
          animate={{ y: 0 }}
          exit={{ y: "120%" }}
          transition={{ type: "spring", stiffness: 420, damping: 38 }}
          data-testid="sticky-atc"
        >
          <div className="flex items-center gap-3 rounded-[22px] bg-white/85 p-2 pl-2.5 shadow-[var(--shadow-sheet)] ring-1 ring-white backdrop-blur-xl">
            <div className="relative size-11 shrink-0 overflow-hidden rounded-[14px] bg-mist">
              <Image src={variant.images[0].src} alt="" fill sizes="44px" className="object-cover" />
            </div>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-medium">{product.shortName}</p>
              <p className="truncate text-xs text-muted">
                {variant.name} · <span className="font-medium tabular-nums text-teal">{formatPrice(variant.priceCents)}</span>
              </p>
            </div>
            <button
              type="button"
              disabled={full}
              onClick={() => {
                add(variant.id, 1);
                open();
              }}
              className="btn btn-primary min-h-11 shrink-0 px-5 text-sm"
              aria-label={`Add ${product.shortName}, ${variant.name}, to cart`}
            >
              {full ? "In Bag" : "Add to Cart"}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
