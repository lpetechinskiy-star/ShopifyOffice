import type { Metadata } from "next";

import { DemoCheckout } from "@/components/DemoCheckout";

export const metadata: Metadata = {
  title: "Checkout (Demo)",
  robots: { index: false },
};

export default function CheckoutPage() {
  return <DemoCheckout />;
}
