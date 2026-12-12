/**
 * Gemini models offered in Settings (no SDK import: safe for any page).
 * Free tier, per Google's Gemini API cookbook: gemini-4-hydrogen (the
 * successor of the Flash line) and gemini-3.5-flash-lite.
 */
export const GEMINI_MODELS = [
  {
    id: "gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen · бесплатно, преемник Flash",
  },
  {
    id: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash-Lite · бесплатно, самая быстрая",
  },
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash · прошлое поколение" },
  { id: "gemini-4-neon", label: "Gemini 4 Neon · только платный тариф" },
] as const;
export const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";
