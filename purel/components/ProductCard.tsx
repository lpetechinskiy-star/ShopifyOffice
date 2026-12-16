"use client";

import { SiteLink as Link } from "@/components/SiteLink";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Info, RotateCcw, Truck } from "lucide-react";
import { useEffect, useState } from "react";

import { product } from "@/data/product";
import { useCart } from "@/lib/cart";
import { useSelection } from "@/lib/selection";
import { cn, formatPrice } from "@/lib/utils";
import { QuantityStepper } from "./QuantityStepper";

export function ProductCard() {
  const { variant, setVariantId } = useSelection();
  const { add, open, lines } = useCart();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!added) return;
    const t = window.setTimeout(() => setAdded(false), 1800);
    return () => window.clearTimeout(t);
  }, [added]);

  const inCart = lines.find((l) => l.variantId === variant.id)?.quantity ?? 0;
  const room = Math.max(0, product.maxQuantity - inCart);
  const maxQty = Math.max(1, room);

  const onAdd = () => {
    if (!variant.available || room === 0) return;
    add(variant.id, Math.min(qty, room));
    setAdded(true);
    setQty(1);
    window.setTimeout(open, 350);
  };

  return (
    <div className="rounded-[28px] bg-white/85 p-6 shadow-[var(--shadow-lift)] ring-1 ring-white backdrop-blur-xl md:p-8">
      <div className="flex items-start gap-4">
        <div className="relative size-16 shrink-0 overflow-hidden rounded-[12px] bg-mist lg:hidden">
          <Image src={variant.images[0].src} alt="" fill sizes="64px" className="object-cover" />
        </div>
        <div>
          <p className="eyebrow">{product.category}</p>
          <h2 id="product-title" className="mt-2 text-[1.75rem] font-semibold leading-tight tracking-[-0.025em] md:text-[2rem]">
            {product.name}
          </h2>
        </div>
      </div>
      <p className="mt-4 text-[0.9375rem] leading-relaxed text-muted">{product.description}</p>

      <div className="mt-6 flex items-center gap-3">
        <p className="text-[1.75rem] font-semibold tabular-nums tracking-[-0.03em] text-teal" data-testid="price">
          {formatPrice(variant.priceCents)}
        </p>
        {product.pricing.isPlaceholder && (
          <span className="rounded-full bg-coral-soft px-2.5 py-1 text-xs font-medium text-[#8a4527]" title="Final retail price to be confirmed">
            Demo price
          </span>
        )}
      </div>

      <fieldset className="mt-7">
        <legend className="text-sm text-muted">
          Finish: <span className="font-medium text-ink">{variant.name}</span>
        </legend>
        <div className="mt-3 flex flex-wrap gap-2.5" role="radiogroup" aria-label="Finish">
          {product.variants.map((v) => {
            const selected = v.id === variant.id;
            return (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setVariantId(v.id)}
                onKeyDown={(e) => {
                  const i = product.variants.findIndex((x) => x.id === variant.id);
                  const n = product.variants.length;
                  if (e.key === "ArrowRight" || e.key === "ArrowDown") setVariantId(product.variants[(i + 1) % n].id);
                  else if (e.key === "ArrowLeft" || e.key === "ArrowUp") setVariantId(product.variants[(i - 1 + n) % n].id);
                  else return;
                  e.preventDefault();
                }}
                tabIndex={selected ? 0 : -1}
                disabled={!v.available}
                className={cn(
                  "flex min-h-11 items-center gap-2.5 rounded-full border py-1.5 pl-1.5 pr-4 text-sm transition",
                  selected ? "border-teal bg-mist/60 shadow-[0_0_0_1px_var(--color-teal)]" : "border-line bg-paper hover:border-teal/40",
                )}
              >
                <span className="size-7 rounded-full border border-black/10" style={{ background: v.swatch }} aria-hidden="true" />
                {v.name}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-7 flex items-stretch gap-3">
        <QuantityStepper value={Math.min(qty, maxQty)} onChange={setQty} max={maxQty} />
        <button
          type="button"
          onClick={onAdd}
          disabled={!variant.available || room === 0}
          className="btn btn-primary relative flex-1 overflow-hidden"
          data-testid="add-to-cart"
        >
          <AnimatePresence mode="wait" initial={false}>
            {added ? (
              <motion.span key="added" className="flex items-center gap-2" initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }}>
                <Check className="size-4" strokeWidth={2.2} aria-hidden="true" /> Added to Bag
              </motion.span>
            ) : (
              <motion.span key="add" initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }}>
                {room === 0 ? "Maximum in bag" : "Add to Cart"}
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </div>
      {room === 0 && <p className="mt-2 text-xs text-muted">You can order up to {product.maxQuantity} per finish.</p>}

      <ul className="mt-7 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <li className="flex gap-3 rounded-[16px] bg-mist/60 p-4">
          <Truck className="mt-0.5 size-[18px] shrink-0 text-teal" strokeWidth={1.6} aria-hidden="true" />
          <div>
            <p className="font-medium">Delivery</p>
            <p className="mt-0.5 text-muted">{product.delivery}</p>
          </div>
        </li>
        <li className="flex gap-3 rounded-[16px] bg-mist/60 p-4">
          <RotateCcw className="mt-0.5 size-[18px] shrink-0 text-teal" strokeWidth={1.6} aria-hidden="true" />
          <div>
            <p className="font-medium">Returns</p>
            <p className="mt-0.5 text-muted">
              {product.returns}{" "}
              <Link href="/info/returns" className="text-teal underline decoration-teal/30 underline-offset-4 hover:decoration-teal">
                Returns page
              </Link>
            </p>
          </div>
        </li>
      </ul>
      <p className="mt-5 flex gap-2 text-xs leading-relaxed text-muted">
        <Info className="mt-px size-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
        This is a demo store. Checkout is not connected, so no payment is taken and no order is placed.
      </p>
    </div>
  );
}
