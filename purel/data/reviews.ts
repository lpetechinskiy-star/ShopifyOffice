export type Review = {
  id: string;
  /** Display name exactly as the customer agreed to publish it. */
  author: string;
  /** 1–5, only from a real, verified purchase. */
  rating: number;
  title: string;
  body: string;
  /** ISO date of the review. */
  date: string;
  verifiedPurchase: boolean;
};

/**
 * Real customer reviews only. Leave this list empty until reviews come from
 * actual buyers (for example a Shopify reviews app); the section shows an
 * honest empty state meanwhile.
 */
export const reviews: Review[] = [];
