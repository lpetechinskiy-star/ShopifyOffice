import type { StaticImageData } from "next/image";

import white34 from "@/public/images/product/white-34.jpg";
import whiteFront from "@/public/images/product/white-front.jpg";
import whiteProfile from "@/public/images/product/white-profile.jpg";
import whiteDetail from "@/public/images/product/white-detail.jpg";
import whiteUnderside from "@/public/images/product/white-underside.jpg";
import graphite34 from "@/public/images/product/graphite-34.jpg";
import graphiteFront from "@/public/images/product/graphite-front.jpg";
import graphiteProfile from "@/public/images/product/graphite-profile.jpg";
import graphiteDetail from "@/public/images/product/graphite-detail.jpg";
import graphiteUnderside from "@/public/images/product/graphite-underside.jpg";

export type GalleryImage = { src: StaticImageData; alt: string };

export type Variant = {
  id: string;
  /** Finish name shown to the customer. */
  name: string;
  /** Swatch colour for the selector. */
  swatch: string;
  /** Price in cents. See `pricing.isPlaceholder`. */
  priceCents: number;
  available: boolean;
  images: GalleryImage[];
  /** Fill in when the store is connected to Shopify (gid://shopify/ProductVariant/…). */
  shopifyVariantId: string | null;
};

export type Spec = { label: string; value: string | null };

const shots = (finish: string, s: StaticImageData[]): GalleryImage[] => [
  { src: s[0], alt: `PUREL window cleaning robot in ${finish}, three-quarter view (concept render)` },
  { src: s[1], alt: `PUREL in ${finish}, front view showing the control and status light (concept render)` },
  { src: s[2], alt: `PUREL in ${finish}, side profile showing the slim layered body (concept render)` },
  { src: s[3], alt: `Close-up of the PUREL control ring and wordmark in ${finish} (concept render)` },
  { src: s[4], alt: `Underside of PUREL with its cleaning pad (concept render)` },
];

/**
 * The single product of the store. Edit this file to change the name, copy,
 * price, finishes and specifications — every section reads from here.
 */
export const product = {
  id: "purel-window-robot",
  handle: "purel-window-cleaning-robot",
  name: "PUREL Window Cleaning Robot",
  shortName: "PUREL Robot",
  category: "Automatic Window Cleaning Robot",
  description:
    "A compact robot that moves across your windows so you don't have to. Place it on the glass, start a cycle, and get back to your day.",
  pricing: {
    /**
     * true until a real retail price is set. While true the UI labels the
     * price as a demo price. Set to false once pricing is final.
     */
    isPlaceholder: true,
  },
  maxQuantity: 5,
  variants: [
    {
      id: "cloud-white",
      name: "Cloud White",
      swatch: "#F1F2F3",
      priceCents: 19900,
      available: true,
      images: shots("Cloud White", [white34, whiteFront, whiteProfile, whiteDetail, whiteUnderside]),
      shopifyVariantId: null,
    },
    {
      id: "graphite",
      name: "Graphite",
      swatch: "#3A4045",
      priceCents: 19900,
      available: true,
      images: shots("Graphite", [graphite34, graphiteFront, graphiteProfile, graphiteDetail, graphiteUnderside]),
      shopifyVariantId: null,
    },
  ] satisfies Variant[] as Variant[],
  /** Shown under the add-to-cart button. Placeholder until logistics are confirmed. */
  delivery: "Delivery options, costs and timing will be confirmed at launch.",
  returns: "Our return policy will be published before the first order ships.",
  /**
   * Technical specifications. `null` renders as "To be confirmed" — never
   * fill these with estimates; use the manufacturer's verified figures.
   */
  specs: [
    { label: "Dimensions", value: null },
    { label: "Weight", value: null },
    { label: "Power & battery", value: null },
    { label: "Cleaning modes", value: null },
    { label: "Safety features", value: null },
    { label: "Noise level", value: null },
    { label: "Compatible windows", value: null },
    { label: "Warranty", value: null },
    { label: "In the box", value: null },
  ] satisfies Spec[] as Spec[],
  /** gid://shopify/Product/… once connected. */
  shopifyProductId: null as string | null,
};

export function getVariant(id: string | undefined | null): Variant | undefined {
  return product.variants.find((v) => v.id === id);
}

export const defaultVariant = product.variants[0];
