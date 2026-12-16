import type { CartLine } from "./cart";

/**
 * Checkout boundary. Today the store runs in demo mode: nothing is sent
 * anywhere and no payment is taken.
 *
 * To connect Shopify later:
 *  1. Fill `shopifyVariantId` on each variant in data/product.ts.
 *  2. Implement `createCheckout` with the Storefront API `cartCreate`
 *     mutation (lines → { merchandiseId: shopifyVariantId, quantity }).
 *  3. Redirect the browser to the returned `checkoutUrl`.
 */
export const commerceMode: "demo" | "shopify" = "demo";

export type CheckoutResult = { mode: "demo" } | { mode: "shopify"; checkoutUrl: string };

export async function createCheckout(lines: CartLine[]): Promise<CheckoutResult> {
  void lines;
  return { mode: "demo" };
}
