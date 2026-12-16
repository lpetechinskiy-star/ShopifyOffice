"use client";

import Image from "next/image";
import { SiteLink as Link } from "@/components/SiteLink";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { ShoppingBag, X } from "lucide-react";

import { getVariant, product } from "@/data/product";
import { useCart } from "@/lib/cart";
import { useDialog, useScrollLock } from "@/lib/dialog";
import { useMedia } from "@/lib/use-media";
import { formatPrice } from "@/lib/utils";
import { QuantityStepper } from "./QuantityStepper";

/** Bag: a bottom sheet on phones (drag down to close), a side panel from tablet up. */
export function CartDrawer() {
  const cart = useCart();
  const { isOpen, close, lines, count, subtotalCents } = cart;
  const wide = useMedia("(min-width: 768px)");
  const drag = useDragControls();
  useScrollLock(isOpen);
  const ref = useDialog<HTMLDivElement>(isOpen, close);

  const panel = wide
    ? { initial: { x: "100%" }, animate: { x: 0 }, exit: { x: "100%" } }
    : { initial: { y: "100%" }, animate: { y: 0 }, exit: { y: "100%" } };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[60]" data-testid="cart-drawer">
          <motion.div
            className="absolute inset-0 bg-teal-night/40 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={close}
            aria-hidden="true"
          />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-title"
            tabIndex={-1}
            {...panel}
            transition={{ type: "spring", stiffness: 380, damping: 40 }}
            drag={wide ? false : "y"}
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 600) close();
            }}
            className={
              wide
                ? "absolute inset-y-0 right-0 flex w-[min(440px,100%)] flex-col bg-canvas shadow-[var(--shadow-lift)]"
                : "absolute inset-x-0 bottom-0 flex max-h-[90dvh] flex-col rounded-t-[28px] bg-canvas shadow-[var(--shadow-sheet)]"
            }
          >
            {!wide && (
              <div
                className="flex shrink-0 cursor-grab touch-none justify-center pb-1 pt-3 active:cursor-grabbing"
                onPointerDown={(e) => drag.start(e)}
                aria-hidden="true"
              >
                <span className="h-1 w-10 rounded-full bg-teal/25" />
              </div>
            )}
            <div
              className="flex shrink-0 items-center justify-between px-5 pb-3 pt-2 md:px-6 md:pt-5"
              onPointerDown={(e) => !wide && drag.start(e)}
            >
              <h2 id="cart-title" className="text-lg font-semibold tracking-[-0.015em]">
                Your Bag{count > 0 && <span className="ml-1.5 font-normal text-muted">({count})</span>}
              </h2>
              <button type="button" onClick={close} aria-label="Close bag" className="-mr-2 grid size-11 place-items-center rounded-full hover:bg-mist hover:text-teal">
                <X className="size-5" strokeWidth={1.7} aria-hidden="true" />
              </button>
            </div>

            {lines.length === 0 ? (
              <div className="flex flex-col items-center px-6 pb-[max(32px,env(safe-area-inset-bottom))] pt-10 text-center md:flex-1 md:justify-center">
                <span className="grid size-14 place-items-center rounded-full bg-mint/60 text-teal">
                  <ShoppingBag className="size-6 text-muted" strokeWidth={1.5} aria-hidden="true" />
                </span>
                <p className="mt-5 font-medium">Your bag is empty</p>
                <p className="mt-1 max-w-xs text-sm text-muted">Add the {product.shortName} to get started.</p>
                <Link href="/#product" onClick={close} className="btn btn-primary mt-7 w-full max-w-xs" data-autofocus>
                  Continue Shopping
                </Link>
              </div>
            ) : (
              <>
                <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto overscroll-contain border-t border-line px-5 md:px-6">
                  <AnimatePresence initial={false}>
                    {lines.map((line) => {
                      const v = getVariant(line.variantId);
                      if (!v) return null;
                      return (
                        <motion.li
                          key={line.variantId}
                          layout
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.25 }}
                          className="flex gap-4 overflow-hidden py-5"
                          data-testid="cart-line"
                        >
                          <div className="relative size-20 shrink-0 overflow-hidden rounded-[14px] bg-mist">
                            <Image src={v.images[0].src} alt="" fill sizes="80px" className="object-cover" />
                          </div>
                          <div className="flex min-w-0 flex-1 flex-col">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="line-clamp-2 font-medium leading-snug">{product.name}</p>
                                <p className="text-sm text-muted">{v.name}</p>
                              </div>
                              <p className="shrink-0 font-medium tabular-nums" data-testid="line-total">
                                {formatPrice(v.priceCents * line.quantity)}
                              </p>
                            </div>
                            <div className="mt-auto flex items-center justify-between pt-3">
                              <QuantityStepper
                                size="sm"
                                value={line.quantity}
                                max={product.maxQuantity}
                                onChange={(n) => cart.setQuantity(line.variantId, n)}
                                label={`Quantity, ${v.name}`}
                              />
                              <button
                                type="button"
                                onClick={() => cart.remove(line.variantId)}
                                className="rounded-md px-1 text-sm text-muted underline decoration-line-strong underline-offset-4 hover:text-teal hover:decoration-teal"
                                aria-label={`Remove ${product.name}, ${v.name}`}
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>
                <div className="shrink-0 border-t border-line bg-gradient-to-b from-mist to-canvas px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-5 md:px-6 md:pb-6">
                  <div className="flex items-baseline justify-between">
                    <p className="font-medium">Subtotal</p>
                    <p className="text-lg font-semibold tabular-nums" data-testid="subtotal">
                      {formatPrice(subtotalCents)}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {product.pricing.isPlaceholder ? "Demo prices. " : ""}Shipping and taxes would be calculated at checkout.
                  </p>
                  <Link href="/checkout" onClick={close} className="btn btn-primary mt-5 w-full" data-testid="checkout-link">
                    Checkout <span className="font-normal text-white/70">(Demo)</span>
                  </Link>
                  <button type="button" onClick={close} className="btn mt-2 w-full text-teal hover:bg-mist">
                    Continue Shopping
                  </button>
                </div>
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
