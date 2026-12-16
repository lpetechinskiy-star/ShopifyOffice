export type NavLink = { label: string; href: string };

/** Header navigation (desktop center links + mobile menu). */
export const mainNav: NavLink[] = [
  { label: "Home", href: "/#top" },
  { label: "Our Technology", href: "/#technology" },
  { label: "How It Works", href: "/#how-it-works" },
  { label: "FAQ", href: "/#faq" },
];

export const footerNav: { title: string; links: NavLink[] }[] = [
  {
    title: "Explore",
    links: [
      { label: "Shop", href: "/#product" },
      { label: "About", href: "/info/about" },
      { label: "Contact", href: "/info/contact" },
      { label: "FAQ", href: "/#faq" },
    ],
  },
  {
    title: "Policies",
    links: [
      { label: "Shipping", href: "/info/shipping" },
      { label: "Returns", href: "/info/returns" },
      { label: "Privacy", href: "/info/privacy" },
      { label: "Terms", href: "/info/terms" },
    ],
  },
];
