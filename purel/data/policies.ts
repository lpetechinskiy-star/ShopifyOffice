export type InfoPage = {
  slug: string;
  title: string;
  intro: string;
  sections: { heading: string; body: string }[];
};

const pending =
  "This section is a placeholder. Replace it with the final text before the store accepts real orders.";

/** Policy and company pages under /info/[slug]. All copy here is placeholder text. */
export const infoPages: InfoPage[] = [
  {
    slug: "about",
    title: "About PUREL",
    intro:
      "PUREL is a new smart-home brand with one idea: everyday technology should feel simple. Our first product is an automatic window cleaning robot.",
    sections: [
      { heading: "What we make", body: "Considered devices for the home, designed to quietly take care of small, repetitive chores." },
      { heading: "Our story", body: pending },
    ],
  },
  {
    slug: "contact",
    title: "Contact",
    intro: "We would love to hear from you.",
    sections: [
      {
        heading: "Customer care",
        body: "Contact details will be published here before launch. Until then, the answers we have are collected in the FAQ.",
      },
    ],
  },
  {
    slug: "shipping",
    title: "Shipping",
    intro: "Delivery regions, carriers, costs and timing will be confirmed before launch.",
    sections: [
      { heading: "Where we ship", body: pending },
      { heading: "Delivery times and costs", body: pending },
    ],
  },
  {
    slug: "returns",
    title: "Returns",
    intro: "Our return window and conditions will be confirmed before launch.",
    sections: [
      { heading: "Return window", body: pending },
      { heading: "How to start a return", body: pending },
    ],
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    intro: "This demo storefront does not collect personal or payment information. Your cart is saved only in your own browser.",
    sections: [
      { heading: "What this demo stores", body: "Only the contents of your cart, kept in your browser's local storage. Nothing is sent to a server." },
      { heading: "Full policy", body: pending },
    ],
  },
  {
    slug: "terms",
    title: "Terms of Service",
    intro: "The terms that will apply to purchases from PUREL.",
    sections: [{ heading: "Terms", body: pending }],
  },
];

export function getInfoPage(slug: string) {
  return infoPages.find((p) => p.slug === slug);
}
