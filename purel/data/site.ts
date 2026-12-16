/**
 * Brand-wide settings. Everything a store owner would change lives in
 * /data — components never hard-code copy, prices or links.
 */
export const site = {
  name: "PUREL",
  tagline: "Smart Living, Made Simple.",
  description:
    "PUREL is a smart-home brand focused on simple, thoughtful technology. Our first product is an automatic window cleaning robot designed to make everyday window care simpler.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3200",
  locale: "en-US",
  currency: "USD",
  announcement: "Discover a smarter way to care for your home.",
  /**
   * Social profiles. Leave href empty until the account exists —
   * empty entries are not rendered.
   */
  social: [
    { label: "Instagram", href: "" },
    { label: "YouTube", href: "" },
    { label: "TikTok", href: "" },
    { label: "Facebook", href: "" },
  ] as { label: "Instagram" | "YouTube" | "TikTok" | "Facebook"; href: string }[],
  /** Shown in the footer and on concept imagery. Remove once real photography is in. */
  imageryNote: "Product images and animation are concept renders of the PUREL design.",
};
