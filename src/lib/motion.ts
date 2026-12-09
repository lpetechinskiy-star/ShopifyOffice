/**
 * Motion design tokens. Every animated surface in the app draws its timing
 * from here so the product moves with one voice: quick, decelerating
 * entrances, quieter exits, springs only for things the user drags or
 * points at. Animate transform and opacity only.
 */
import type { Transition, Variants } from "framer-motion";

export const duration = {
  /** state flips: hover tint, press */
  instant: 0.12,
  /** small UI: tooltips, badges, indicator moves */
  fast: 0.2,
  /** panels, cards, list rows */
  base: 0.32,
  /** page sections, numbers counting */
  slow: 0.6,
  /** camera moves and scene changes */
  scene: 0.9,
} as const;

export const ease = {
  /** default entrance: fast start, long soft landing */
  out: [0.22, 1, 0.36, 1] as [number, number, number, number],
  /** symmetric moves between two resting states */
  inOut: [0.65, 0, 0.35, 1] as [number, number, number, number],
  /** emphasized entrance for hero elements */
  emphasized: [0.2, 0, 0, 1] as [number, number, number, number],
  /** exits get out of the way */
  exit: [0.4, 0, 1, 1] as [number, number, number, number],
} as const;

export const spring = {
  /** sidebar indicator, segmented controls */
  indicator: {
    type: "spring",
    stiffness: 520,
    damping: 42,
    mass: 0.9,
  } satisfies Transition,
  /** hover lift on cards and plates */
  hover: { type: "spring", stiffness: 380, damping: 30 } satisfies Transition,
  /** larger panels and drawers */
  panel: {
    type: "spring",
    stiffness: 240,
    damping: 30,
    mass: 1,
  } satisfies Transition,
} as const;

export const transition = {
  enter: { duration: duration.base, ease: ease.out } satisfies Transition,
  exit: { duration: duration.fast, ease: ease.exit } satisfies Transition,
  section: {
    duration: duration.slow,
    ease: ease.emphasized,
  } satisfies Transition,
} as const;

/** Rise-and-fade entrance used by sections and cards. */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: transition.section },
};

export const fade: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: transition.enter },
};

/** Parent that reveals its children one after another. */
export function stagger(gap = 0.06, delay = 0): Variants {
  return {
    hidden: {},
    show: { transition: { staggerChildren: gap, delayChildren: delay } },
  };
}

/** Floating panels (hover cards, popovers). */
export const pop: Variants = {
  hidden: { opacity: 0, y: 6, scale: 0.98 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: duration.fast, ease: ease.out },
  },
  exit: {
    opacity: 0,
    y: 4,
    scale: 0.99,
    transition: { duration: duration.instant, ease: ease.exit },
  },
};
