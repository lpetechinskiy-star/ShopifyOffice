/** Deterministic PRNG so the scene is identical on every load. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Spine colours for books, muted and warm. */
export const BOOK_COLORS = [
  "#6b5444",
  "#3d4a42",
  "#7a6a55",
  "#2f3438",
  "#8a7a64",
  "#4b3a31",
  "#596459",
  "#a39276",
  "#3a3330",
];
