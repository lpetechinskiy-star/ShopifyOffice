import type { LucideIcon } from "lucide-react";
import { BadgeCheck, MessageSquareText, Receipt, RotateCcw } from "lucide-react";

/**
 * Store promises shown under the hero. These are commitments the business
 * makes, not product claims — keep only the ones you will actually honour.
 */
export const trustPoints: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: BadgeCheck, title: "Honest specifications", body: "Figures are published only once they are verified." },
  { icon: MessageSquareText, title: "Real reviews only", body: "No paid, imported or invented ratings — ever." },
  { icon: Receipt, title: "Clear pricing", body: "Price and delivery cost shown before you pay." },
  { icon: RotateCcw, title: "Straightforward returns", body: "The full policy is on the page, not in fine print." },
];
