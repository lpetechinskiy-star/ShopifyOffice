export type FaqItem = {
  id: string;
  question: string;
  answer: string;
  /** true until the answer has been confirmed against the final product. */
  placeholder?: boolean;
};

export const faq: FaqItem[] = [
  {
    id: "how-it-works",
    question: "How does PUREL clean a window?",
    answer:
      "You place PUREL on the glass, start a cleaning cycle and it moves across the surface on its own. A detailed technical explanation will be published with the final product specifications.",
    placeholder: true,
  },
  {
    id: "window-types",
    question: "Which windows can I use it on?",
    answer:
      "Compatible window types, glass thicknesses and frame styles will be listed here once testing is complete. Please check this answer before ordering.",
    placeholder: true,
  },
  {
    id: "setup",
    question: "Is it difficult to set up?",
    answer:
      "Setup is designed to take three simple steps: position, start, and let the cycle run. Full setup and safety instructions are included in the box.",
    placeholder: true,
  },
  {
    id: "care",
    question: "How do I care for the cleaning pads?",
    answer:
      "Care and replacement guidance for the cleaning pads will be published with the user manual.",
    placeholder: true,
  },
  {
    id: "in-the-box",
    question: "What's included in the box?",
    answer: "The final list of box contents will be confirmed before launch and shown on this page.",
    placeholder: true,
  },
  {
    id: "delivery-returns",
    question: "What are the delivery and return options?",
    answer:
      "Delivery regions, timing and our return policy will be confirmed before launch. See the Shipping and Returns pages for updates.",
    placeholder: true,
  },
];
