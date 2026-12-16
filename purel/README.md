# PUREL storefront

A single-product storefront for **PUREL — Smart Living, Made Simple.**
The product is the PUREL automatic window cleaning robot.

Built with Next.js (App Router), React, TypeScript, Tailwind CSS v4, Framer Motion and Lucide.
This app lives inside the ShopifyOffice repository and uses its `node_modules`, so there is nothing extra to install.

```bash
cd purel
npm run dev        # http://localhost:3200
npm run build && npm run start
npm run test:e2e   # Playwright at 375 / 390 / 430 / 768 / 1440 px (needs a build first)
npm run preview:static   # static copy in out/ (relative paths, flat pages) for the shareable preview
```

The preview build (`PUREL_STATIC=1`) exports plain files: images are not resized, internal links are
ordinary relative links (`components/SiteLink.tsx`) and `_next/` is renamed to `assets/`.
Run `npm run build` again afterwards before `npm run start` or the e2e tests.

## Status: demo store

* **Checkout is a demo.** `/checkout` shows the order summary and states clearly that no payment is taken
  and no order is placed. There are no payment or personal-data fields.
* **The price is a placeholder** (`pricing.isPlaceholder: true`), so the UI labels it "Demo price"
  and the structured data publishes no offer. Set the real price, then switch the flag off.
* **Images and the video are concept renders** (see `public/images/CREDITS.md`) and are labelled as such.
* **No reviews, ratings, counters or badges are invented.** The reviews section shows an empty state until
  `data/reviews.ts` contains real reviews.

## Where to edit things

| What | File |
| --- | --- |
| Name, copy, price, finishes, specifications, delivery/returns text | `data/product.ts` |
| Hero/scene images, step images, demo video | `data/media.ts` (+ files in `public/`) |
| Feature cards | `data/features.ts` |
| FAQ | `data/faq.ts` |
| Navigation and footer links | `data/navigation.ts` |
| Policy and info pages (`/info/...`) | `data/policies.ts` |
| Announcement, social links, brand description | `data/site.ts` |
| Reviews (real ones only) | `data/reviews.ts` |

## Connecting Shopify later

The cart (`lib/cart.tsx`) stores `{ variantId, quantity }` lines in `localStorage`.
`lib/commerce.ts` is the single checkout boundary: fill `shopifyVariantId` on each variant, implement
`createCheckout` with the Storefront API `cartCreate` mutation, and redirect to the returned `checkoutUrl`.

## Before launch: information still needed

* Final retail price per finish, availability, and whether more finishes or bundles exist.
* Verified specifications: dimensions, weight, power/battery, cleaning modes, safety features
  (tether, edge handling), noise, compatible window types, warranty, box contents.
* Real answers for every FAQ entry (all are marked `placeholder: true`).
* Shipping regions, costs and timing; return window and process; privacy policy and terms; contact details.
* Social media URLs (`data/site.ts`; empty entries are hidden).
* Real product photography and real product footage to replace the concept renders.
