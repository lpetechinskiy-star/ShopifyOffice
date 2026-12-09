import * as THREE from "three";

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

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

function finish(
  c: HTMLCanvasElement,
  opts: { repeat?: [number, number]; srgb?: boolean } = {},
) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace =
    opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (opts.repeat) t.repeat.set(...opts.repeat);
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

const cache = new Map<string, THREE.Texture>();
function cached(key: string, make: () => THREE.Texture) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key)!;
}

/** Walnut veneer: long fibres, darker latewood streaks, subtle pores. */
export function walnutTexture(seed = 3) {
  return cached(`walnut${seed}`, () => {
    const [c, g] = canvas(1024, 256);
    const r = rng(seed);
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#4a3426");
    grad.addColorStop(1, "#3c2a1f");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 220; i++) {
      const y = r() * 256;
      const amp = 2 + r() * 6;
      const freq = 0.002 + r() * 0.006;
      const ph = r() * 10;
      g.strokeStyle =
        r() > 0.55
          ? `rgba(28,18,12,${0.12 + r() * 0.22})`
          : `rgba(120,86,60,${0.05 + r() * 0.1})`;
      g.lineWidth = 0.6 + r() * 2.2;
      g.beginPath();
      for (let x = 0; x <= 1024; x += 8) {
        const yy =
          y +
          Math.sin(x * freq + ph) * amp +
          Math.sin(x * freq * 3.1 + ph) * amp * 0.25;
        if (x === 0) g.moveTo(x, yy);
        else g.lineTo(x, yy);
      }
      g.stroke();
    }
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = `rgba(20,12,8,${r() * 0.25})`;
      g.fillRect(r() * 1024, r() * 256, 1 + r() * 3, 0.6);
    }
    return finish(c);
  });
}

/** Fine mottled noise for plaster / concrete (also used as roughness). */
export function noiseTexture(seed = 7, base = "#808080", spread = 26) {
  return cached(`noise${seed}${base}${spread}`, () => {
    const [c, g] = canvas(512, 512);
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) {
      const x = r() * 512;
      const y = r() * 512;
      const rad = 8 + r() * 60;
      const v = Math.round((r() - 0.5) * spread);
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      grad.addColorStop(
        0,
        `rgba(${v > 0 ? "255,255,255" : "0,0,0"},${Math.abs(v) / 255})`,
      );
      grad.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 20000; i++) {
      g.fillStyle = `rgba(${r() > 0.5 ? "255,255,255" : "0,0,0"},${r() * 0.05})`;
      g.fillRect(r() * 512, r() * 512, 1, 1);
    }
    return finish(c);
  });
}

/** Large-format floor tiles with faint joints (dark polished stone). */
export function floorTexture() {
  return cached("floor", () => {
    const [c, g] = canvas(1024, 1024);
    const r = rng(11);
    g.fillStyle = "#5b5753";
    g.fillRect(0, 0, 1024, 1024);
    for (let ty = 0; ty < 2; ty++)
      for (let tx = 0; tx < 2; tx++) {
        const v = Math.round((r() - 0.5) * 14);
        g.fillStyle = `rgba(${v > 0 ? "255,255,255" : "0,0,0"},${Math.abs(v) / 255})`;
        g.fillRect(tx * 512, ty * 512, 512, 512);
      }
    for (let i = 0; i < 700; i++) {
      const x = r() * 1024;
      const y = r() * 1024;
      const rad = 20 + r() * 90;
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      grad.addColorStop(
        0,
        `rgba(${r() > 0.5 ? "255,255,255" : "0,0,0"},${r() * 0.05})`,
      );
      grad.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    g.strokeStyle = "rgba(20,18,16,0.55)";
    g.lineWidth = 2;
    for (const p of [0, 512, 1024]) {
      g.beginPath();
      g.moveTo(p, 0);
      g.lineTo(p, 1024);
      g.moveTo(0, p);
      g.lineTo(1024, p);
      g.stroke();
    }
    return finish(c);
  });
}

/**
 * Evening skyline seen through the windows: deep blue sky warming towards
 * the horizon, three haze layers of towers and lit windows.
 */
export function skylineTexture() {
  return cached("skyline", () => {
    const W = 2048;
    const H = 1024;
    const [c, g] = canvas(W, H);
    const r = rng(23);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#0b1524");
    sky.addColorStop(0.45, "#16304a");
    sky.addColorStop(0.72, "#3a5568");
    sky.addColorStop(0.86, "#b88a62");
    sky.addColorStop(1, "#6a5246");
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    // a few faint stars high up
    for (let i = 0; i < 70; i++) {
      g.fillStyle = `rgba(230,236,255,${0.15 + r() * 0.35})`;
      g.fillRect(r() * W, r() * H * 0.35, 1.4, 1.4);
    }
    const layers = [
      {
        base: 0.78,
        min: 0.12,
        max: 0.32,
        w: [40, 110],
        color: "#2b3a4a",
        win: 0.12,
        alpha: 0.5,
      },
      {
        base: 0.86,
        min: 0.16,
        max: 0.48,
        w: [60, 150],
        color: "#18222e",
        win: 0.22,
        alpha: 0.75,
      },
      {
        base: 0.98,
        min: 0.2,
        max: 0.62,
        w: [90, 210],
        color: "#0d131a",
        win: 0.3,
        alpha: 1,
      },
    ];
    for (const L of layers) {
      let x = -40;
      while (x < W) {
        const bw = L.w[0] + r() * (L.w[1] - L.w[0]);
        const bh = (L.min + r() * (L.max - L.min)) * H;
        const top = L.base * H - bh;
        g.fillStyle = L.color;
        g.fillRect(x, top, bw, H - top);
        if (r() > 0.7)
          g.fillRect(x + bw * 0.4, top - 30 - r() * 60, 3, 40 + r() * 60);
        // windows
        const cols = Math.floor(bw / 11);
        const rows = Math.floor(bh / 15);
        for (let cy = 1; cy < rows; cy++)
          for (let cx = 1; cx < cols; cx++) {
            if (r() > L.win) continue;
            const warm = r() > 0.35;
            g.fillStyle = warm
              ? `rgba(255,${190 + r() * 40},${120 + r() * 50},${0.35 + r() * 0.55 * L.alpha})`
              : `rgba(170,210,255,${0.25 + r() * 0.4 * L.alpha})`;
            g.fillRect(x + cx * 11, top + cy * 15, 5, 7);
          }
        x += bw + r() * 10;
      }
    }
    // aircraft warning lights
    for (let i = 0; i < 9; i++) {
      g.fillStyle = "rgba(255,80,60,0.9)";
      g.beginPath();
      g.arc(r() * W, H * (0.4 + r() * 0.25), 2, 0, Math.PI * 2);
      g.fill();
    }
    return finish(c, {});
  });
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
