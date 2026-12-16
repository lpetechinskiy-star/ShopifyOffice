export type Feature = {
  id: string;
  icon: "sparkles" | "power" | "shapes" | "home";
  title: string;
  body: string;
};

/**
 * Feature cards. Copy describes intent and design only — add measured
 * specifications (battery, speed, noise, safety, certifications…) to
 * `product.specs` once they are confirmed by the manufacturer.
 */
export const features: Feature[] = [
  {
    id: "smart-cleaning",
    icon: "sparkles",
    title: "Smart Cleaning Technology",
    body: "Moves across the glass in an organised pattern, so you can set it going and turn your attention elsewhere.",
  },
  {
    id: "convenient-operation",
    icon: "power",
    title: "Convenient Operation",
    body: "A single, clearly marked control and a calm status light. Designed to be understood at a glance.",
  },
  {
    id: "modern-design",
    icon: "shapes",
    title: "Modern Design",
    body: "A soft, rounded form in quiet finishes that sits comfortably in a contemporary home.",
  },
  {
    id: "everyday-convenience",
    icon: "home",
    title: "Everyday Convenience",
    body: "Made to turn an occasional chore into a simple, regular routine — less planning, more daylight.",
  },
];
