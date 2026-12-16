"use client";

import Image from "next/image";
import { SiteLink as Link } from "@/components/SiteLink";
import { Info, Lock } from "lucide-react";

import { getVariant, product } from "@/data/product";
import { useCart } from "@/lib/cart";
import { commerceMode } from "@/lib/commerce";
import { formatPrice } from "@/lib/utils";

/**
 * Demo checkout: a summary of the bag and a clear notice that nothing can be
 * bought yet. No form fields, no payment details, no fake confirmation.
 */
export function DemoCheckout() {
  const { lines, hydrated, subtotalCents, count } = useCart();

  return (
    <div className="aura aura-cream-right aura-fade">
    <div className="container-page max-w-5xl py-12 md:py-20">
      <p className="eyebrow">Checkout</p>
      <h1 className="mt-3 text-title font-semibold">Checkout preview</h1>

      <div
        role="note"
        className="mt-8 flex gap-4 rounded-[22px] bg-mint/50 p-5 ring-1 ring-white/70 md:p-6"
        data-testid="demo-notice"
      >
        <Info className="mt-0.5 size-5 shrink-0 text-teal" strokeWidth={1.7} aria-hidden="true" />
        <div>
          <p className="font-medium">This is a demo store — you can&apos;t place an order here.</p>
          <p className="mt-1 text-[0.9375rem] leading-relaxed text-muted">
            Checkout isn&apos;t connected to a payment provider yet ({commerceMode} mode). No payment details are requested, no payment is taken
            and no order is created. When PUREL launches, this step will hand over to a secure hosted checkout.
          </p>
        </div>
      </div>

      <div className="mt-10 grid gap-8 md:grid-cols-12">
        <section aria-labelledby="summary-title" className="card p-6 md:col-span-7 md:p-8">
          <h2 id="summary-title" className="text-lg font-semibold tracking-[-0.015em]">
            Order summary {hydrated && count > 0 && <span className="font-normal text-muted">({count})</span>}
          </h2>
          {!hydrated ? (
            <div className="mt-6 h-24 animate-pulse rounded-[12px] bg-mist" />
          ) : lines.length === 0 ? (
            <div className="mt-6">
              <p className="text-muted">Your bag is empty.</p>
              <Link href="/#product" className="btn btn-primary mt-6">
                Explore the Product
              </Link>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {lines.map((l) => {
                const v = getVariant(l.variantId);
                if (!v) return null;
                return (
                  <li key={l.variantId} className="flex items-center gap-4 py-4">
                    <div className="relative size-16 shrink-0 overflow-hidden rounded-[12px] bg-mist">
                      <Image src={v.images[0].src} alt="" fill sizes="64px" className="object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{product.name}</p>
                      <p className="text-sm text-muted">
                        {v.name} · Qty {l.quantity}
                      </p>
                    </div>
                    <p className="font-medium tabular-nums">{formatPrice(v.priceCents * l.quantity)}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="md:col-span-5">
          <div className="card p-6 md:p-8">
            <dl className="space-y-3 text-[0.9375rem]">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd className="tabular-nums">{hydrated ? formatPrice(subtotalCents) : "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Shipping</dt>
                <dd className="text-muted">Not available in demo</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Taxes</dt>
                <dd className="text-muted">Not available in demo</dd>
              </div>
            </dl>
            {product.pricing.isPlaceholder && <p className="mt-4 text-xs text-muted">Prices shown are demo prices.</p>}
            <button type="button" disabled className="btn btn-primary mt-6 w-full" aria-describedby="checkout-disabled">
              <Lock className="size-4" strokeWidth={1.8} aria-hidden="true" />
              Checkout unavailable in demo
            </button>
            <p id="checkout-disabled" className="mt-3 text-center text-xs text-muted">
              Payments are switched off on this demo store.
            </p>
            <Link href="/" className="btn mt-2 w-full text-teal hover:bg-mist">
              Back to store
            </Link>
          </div>
        </aside>
      </div>
    </div>
    </div>
  );
}
