import { memo } from "react";

/**
 * Static architecture of the AI Office in a 1600 × 860 coordinate space:
 * panoramic windows with a night skyline, linear ceiling lights, a dark wall
 * with a media wall in the middle, a polished floor with reflections and
 * plants. Pure SVG, no animation — cheap to render on any laptop.
 */

export const SCENE_W = 1600;
export const SCENE_H = 860;
export const WALL_BOTTOM = 440;
/** The wall screen area (HTML overlay is positioned on top of it). */
export const SCREEN_BOX = { x: 574, y: 78, w: 452, h: 268 };

/** Deterministic pseudo-random numbers so server and client render the same city. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface Building {
  x: number;
  w: number;
  h: number;
  lit: { x: number; y: number; w: number; o: number }[];
}

function makeSkyline(seed: number, x0: number, x1: number, horizon: number, layer: "far" | "near"): Building[] {
  const r = rng(seed);
  const out: Building[] = [];
  let x = x0 - 10;
  while (x < x1) {
    const w = layer === "far" ? 26 + r() * 40 : 34 + r() * 58;
    const h = layer === "far" ? 60 + r() * 120 : 50 + r() * 170;
    const lit: Building["lit"] = [];
    if (layer === "near") {
      const cols = Math.max(2, Math.floor(w / 11));
      const rows = Math.floor(h / 13);
      for (let c = 0; c < cols; c++) {
        for (let rr = 1; rr < rows; rr++) {
          if (r() < 0.16) lit.push({ x: x + 5 + c * 10, y: horizon - h + rr * 13, w: 4.5, o: 0.35 + r() * 0.55 });
        }
      }
    }
    out.push({ x, w, h, lit });
    x += w + (layer === "far" ? 2 : 4 + r() * 10);
  }
  return out;
}

function Window({ x, w, seed, moon = false }: { x: number; w: number; seed: number; moon?: boolean }) {
  const top = 62;
  const bottom = 408;
  const horizon = 380;
  const far = makeSkyline(seed, x, x + w, horizon, "far");
  const near = makeSkyline(seed + 7, x, x + w, horizon + 14, "near");
  const clip = `win-${seed}`;
  const panes = 4;
  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <rect x={x} y={top} width={w} height={bottom - top} rx="3" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect x={x} y={top} width={w} height={bottom - top} fill="url(#sky)" />
        {moon && (
          <>
            <circle cx={x + w * 0.7} cy={top + 58} r="13" fill="oklch(0.93 0.02 95)" opacity="0.8" />
            <circle cx={x + w * 0.7} cy={top + 58} r="40" fill="url(#moon)" />
          </>
        )}
        {far.map((b, i) => (
          <rect key={`f${i}`} x={b.x} y={horizon - b.h} width={b.w} height={b.h + 40} fill="oklch(0.25 0.025 235)" />
        ))}
        <rect x={x} y={horizon - 24} width={w} height="60" fill="url(#haze)" />
        {near.map((b, i) => (
          <g key={`n${i}`}>
            <rect x={b.x} y={horizon + 14 - b.h} width={b.w} height={b.h + 40} fill="oklch(0.17 0.018 230)" />
            {b.lit.map((l, j) => (
              <rect key={j} x={l.x} y={l.y} width={l.w} height="6" fill="oklch(0.86 0.1 85)" opacity={l.o} />
            ))}
          </g>
        ))}
        {/* glass reflection */}
        <path d={`M${x} ${top} L${x + w * 0.42} ${top} L${x + w * 0.12} ${bottom} L${x} ${bottom} Z`} fill="oklch(1 0 0 / 0.035)" />
      </g>
      {/* frame and mullions */}
      <rect x={x} y={top} width={w} height={bottom - top} rx="3" fill="none" stroke="oklch(0.1 0.006 200)" strokeWidth="8" />
      {Array.from({ length: panes - 1 }, (_, i) => (
        <rect key={i} x={x + ((i + 1) * w) / panes - 2.5} y={top} width="5" height={bottom - top} fill="oklch(0.1 0.006 200)" />
      ))}
      <rect x={x} y={250} width={w} height="4" fill="oklch(0.1 0.006 200)" />
      <rect x={x - 6} y={bottom + 2} width={w + 12} height="8" rx="2" fill="oklch(0.23 0.008 200)" />
    </g>
  );
}

function Plant({ x, y, s = 1, flip = false }: { x: number; y: number; s?: number; flip?: boolean }) {
  const leaves = [
    { a: -38, l: 70 },
    { a: -18, l: 92 },
    { a: 2, l: 104 },
    { a: 20, l: 88 },
    { a: 40, l: 66 },
    { a: -55, l: 52 },
    { a: 58, l: 50 },
  ];
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <ellipse cx="0" cy="4" rx="46" ry="8" fill="oklch(0 0 0 / 0.45)" />
      {leaves.map((lf, i) => (
        <g key={i} transform={`rotate(${lf.a}) translate(0 -58)`}>
          <path d={`M0 0 Q${-14} ${-lf.l * 0.5} 0 ${-lf.l} Q${14} ${-lf.l * 0.5} 0 0 Z`} fill={i % 2 ? "oklch(0.42 0.09 150)" : "oklch(0.5 0.1 145)"} />
          <path d={`M0 -2 L0 ${-lf.l + 6}`} stroke="oklch(0.3 0.06 150)" strokeWidth="1" />
        </g>
      ))}
      <path d="M-30 -60 L30 -60 L24 2 L-24 2 Z" fill="oklch(0.26 0.01 60)" />
      <path d="M-30 -60 L30 -60 L29 -52 L-29 -52 Z" fill="oklch(0.33 0.012 60)" />
    </g>
  );
}

export const SceneBackdrop = memo(function SceneBackdrop() {
  const floorLines = Array.from({ length: 17 }, (_, i) => -200 + i * 125);
  return (
    <g>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="oklch(0.17 0.03 245)" />
          <stop offset="70%" stopColor="oklch(0.25 0.04 230)" />
          <stop offset="100%" stopColor="oklch(0.36 0.05 70)" />
        </linearGradient>
        <radialGradient id="moon">
          <stop offset="0%" stopColor="oklch(0.95 0.02 95)" stopOpacity="0.25" />
          <stop offset="100%" stopColor="oklch(0.95 0.02 95)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="oklch(0.45 0.06 70)" stopOpacity="0" />
          <stop offset="100%" stopColor="oklch(0.45 0.06 70)" stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="oklch(0.17 0.008 190)" />
          <stop offset="100%" stopColor="oklch(0.215 0.009 180)" />
        </linearGradient>
        <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="oklch(0.2 0.008 190)" />
          <stop offset="100%" stopColor="oklch(0.13 0.006 190)" />
        </linearGradient>
        <linearGradient id="ceiling-light" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="oklch(0.97 0.02 110)" stopOpacity="0.16" />
          <stop offset="100%" stopColor="oklch(0.97 0.02 110)" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="wash" cx="50%" cy="0%" r="100%">
          <stop offset="0%" stopColor="oklch(0.9 0.03 100)" stopOpacity="0.12" />
          <stop offset="100%" stopColor="oklch(0.9 0.03 100)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="reflect" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="oklch(0.5 0.05 230)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="oklch(0.5 0.05 230)" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="rug" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="oklch(0.25 0.02 150)" stopOpacity="0.9" />
          <stop offset="100%" stopColor="oklch(0.2 0.015 150)" stopOpacity="0.6" />
        </radialGradient>
        <radialGradient id="screen-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="oklch(0.79 0.155 128)" stopOpacity="0.1" />
          <stop offset="100%" stopColor="oklch(0.79 0.155 128)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* wall + ceiling */}
      <rect width={SCENE_W} height={WALL_BOTTOM} fill="url(#wall)" />
      <rect width={SCENE_W} height="26" fill="oklch(0.12 0.006 200)" />
      {[
        [120, 520],
        [1080, 1480],
      ].map(([a, b]) => (
        <g key={a}>
          <rect x={a} y="22" width={b - a} height="3" rx="1.5" fill="oklch(0.97 0.02 110)" opacity="0.85" />
          <path d={`M${a} 25 L${b} 25 L${b + 60} 150 L${a - 60} 150 Z`} fill="url(#ceiling-light)" />
        </g>
      ))}
      <rect x="640" y="22" width="320" height="3" rx="1.5" fill="oklch(0.97 0.02 110)" opacity="0.6" />

      <Window x={40} w={500} seed={11} />
      <Window x={1060} w={500} seed={29} moon />

      {/* media wall: wood slats around the screen */}
      <rect x="552" y="40" width="496" height={WALL_BOTTOM - 40} fill="oklch(0.2 0.012 60)" />
      {Array.from({ length: 31 }, (_, i) => (
        <rect key={i} x={556 + i * 16} y="40" width="9" height={WALL_BOTTOM - 40} fill="oklch(0.27 0.03 60)" opacity="0.55" />
      ))}
      <ellipse cx="800" cy="212" rx="330" ry="200" fill="url(#screen-halo)" />
      <rect x={SCREEN_BOX.x - 8} y={SCREEN_BOX.y - 8} width={SCREEN_BOX.w + 16} height={SCREEN_BOX.h + 16} rx="14" fill="oklch(0.08 0.004 200)" />
      {/* low console under the screen */}
      <rect x="610" y="382" width="380" height="40" rx="4" fill="oklch(0.16 0.008 200)" />
      <rect x="610" y="382" width="380" height="3" rx="1.5" fill="oklch(0.79 0.155 128)" opacity="0.5" />
      <path d="M680 382 L700 362 L716 382 Z" fill="oklch(0.42 0.09 150)" />
      <rect x="900" y="366" width="48" height="16" rx="2" fill="oklch(0.3 0.03 60)" />

      {/* wall washers */}
      {[290, 1310].map((cx) => (
        <ellipse key={cx} cx={cx} cy="40" rx="200" ry="300" fill="url(#wash)" />
      ))}

      {/* skirting with a thin accent line */}
      <rect y={WALL_BOTTOM - 6} width={SCENE_W} height="6" fill="oklch(0.11 0.005 200)" />
      <rect y={WALL_BOTTOM - 6} width={SCENE_W} height="1.5" fill="oklch(0.79 0.155 128)" opacity="0.35" />

      {/* floor */}
      <rect y={WALL_BOTTOM} width={SCENE_W} height={SCENE_H - WALL_BOTTOM} fill="url(#floor)" />
      {floorLines.map((x) => (
        <line key={x} x1={800 + (x - 800) * 0.35} y1={WALL_BOTTOM} x2={x} y2={SCENE_H} stroke="oklch(1 0 0 / 0.035)" strokeWidth="1.5" />
      ))}
      {[520, 610, 720].map((y) => (
        <line key={y} x1="0" y1={y} x2={SCENE_W} y2={y} stroke="oklch(1 0 0 / 0.025)" />
      ))}
      {/* window reflections on the polished floor */}
      <path d="M40 440 L540 440 L600 640 L-40 640 Z" fill="url(#reflect)" />
      <path d="M1060 440 L1560 440 L1640 640 L1000 640 Z" fill="url(#reflect)" />
      <ellipse cx="800" cy="700" rx="700" ry="130" fill="url(#rug)" />

      <Plant x={86} y={800} s={1.35} />
      <Plant x={1514} y={800} s={1.35} flip />
    </g>
  );
});
