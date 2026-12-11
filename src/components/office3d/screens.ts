import * as THREE from "three";
import type { AgentId } from "@/lib/agents/registry";
import type { AgentActivity } from "@/lib/domain/agent-status";

/**
 * Desk-monitor content, drawn on a small canvas: a chart, product cards or a
 * table, depending on the agent's role. It is an abstract picture of the
 * work (no numbers, no names), and it only changes while a real task runs.
 */

export type ScreenKind = "cards" | "chart" | "table" | "bars";

export const SCREEN_KIND: Record<AgentId, ScreenKind> = {
  "product-hunter": "cards",
  "market-analyst": "chart",
  "supplier-manager": "table",
  "ad-strategist": "bars",
  "profit-analyst": "chart",
  "store-manager": "cards",
};

const W = 320;
const H = 182;

export interface ScreenCanvas {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
}

export function createScreen(): ScreenCanvas | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  return { canvas, texture };
}

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function roundRect(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}

function chart(c: CanvasRenderingContext2D, accent: string, r: () => number) {
  const x0 = 18;
  const y0 = 46;
  const w = W - 36;
  const h = H - 66;
  c.strokeStyle = "rgba(255,255,255,0.07)";
  c.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = y0 + (h * i) / 4;
    c.beginPath();
    c.moveTo(x0, y);
    c.lineTo(x0 + w, y);
    c.stroke();
  }
  const n = 14;
  const pts: [number, number][] = [];
  let v = 0.35 + r() * 0.2;
  for (let i = 0; i < n; i++) {
    v = Math.min(0.95, Math.max(0.08, v + (r() - 0.42) * 0.22));
    pts.push([x0 + (w * i) / (n - 1), y0 + h * (1 - v)]);
  }
  const grad = c.createLinearGradient(0, y0, 0, y0 + h);
  grad.addColorStop(0, accent + "66");
  grad.addColorStop(1, accent + "00");
  c.fillStyle = grad;
  c.beginPath();
  c.moveTo(pts[0][0], y0 + h);
  pts.forEach(([x, y]) => c.lineTo(x, y));
  c.lineTo(pts[n - 1][0], y0 + h);
  c.fill();
  c.strokeStyle = accent;
  c.lineWidth = 2.5;
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
  const [lx, ly] = pts[n - 1];
  c.fillStyle = "#ffffff";
  c.beginPath();
  c.arc(lx, ly, 3.5, 0, Math.PI * 2);
  c.fill();
}

function bars(c: CanvasRenderingContext2D, accent: string, r: () => number) {
  const n = 9;
  const x0 = 18;
  const y0 = 46;
  const w = W - 36;
  const h = H - 64;
  const bw = (w / n) * 0.62;
  for (let i = 0; i < n; i++) {
    const v = 0.2 + r() * 0.75;
    c.fillStyle = i === n - 1 ? accent : accent + "88";
    roundRect(c, x0 + (w * i) / n, y0 + h * (1 - v), bw, h * v, 3);
  }
}

function cards(c: CanvasRenderingContext2D, accent: string, r: () => number) {
  const cols = 4;
  const rows = 2;
  const gap = 8;
  const cw = (W - 24 - gap * (cols - 1)) / cols;
  const ch = (H - 54 - gap * (rows - 1)) / rows;
  const tints = ["#c9b8a0", "#8fa7a0", "#b78f86", "#9aa3b8", "#c4b36f"];
  for (let i = 0; i < cols * rows; i++) {
    const x = 12 + (i % cols) * (cw + gap);
    const y = 42 + Math.floor(i / cols) * (ch + gap);
    c.fillStyle = "rgba(255,255,255,0.08)";
    roundRect(c, x, y, cw, ch, 5);
    c.fillStyle = tints[Math.floor(r() * tints.length)];
    roundRect(c, x + 5, y + 5, cw - 10, ch * 0.5, 3);
    c.fillStyle = "rgba(255,255,255,0.45)";
    roundRect(c, x + 5, y + ch * 0.62, (cw - 10) * (0.5 + r() * 0.4), 4, 2);
    c.fillStyle = r() > 0.55 ? accent : "rgba(255,255,255,0.22)";
    roundRect(c, x + 5, y + ch * 0.8, (cw - 10) * 0.35, 5, 2);
  }
}

function table(c: CanvasRenderingContext2D, accent: string, r: () => number) {
  const rows = 7;
  const y0 = 42;
  const rh = (H - y0 - 10) / rows;
  for (let i = 0; i < rows; i++) {
    const y = y0 + i * rh;
    if (i % 2 === 0) {
      c.fillStyle = "rgba(255,255,255,0.05)";
      c.fillRect(10, y, W - 20, rh);
    }
    c.fillStyle = "rgba(255,255,255,0.4)";
    roundRect(c, 18, y + rh * 0.38, 50 + r() * 50, 4, 2);
    c.fillStyle = "rgba(255,255,255,0.22)";
    roundRect(c, 150, y + rh * 0.38, 30 + r() * 30, 4, 2);
    c.fillStyle = r() > 0.6 ? accent : "rgba(255,255,255,0.16)";
    roundRect(c, W - 70, y + rh * 0.28, 48, rh * 0.44, 4);
  }
}

/** Paint the monitor for an agent; `frame` advances only while it works. */
export function paintScreen(
  screen: ScreenCanvas,
  kind: ScreenKind,
  accent: string,
  activity: AgentActivity | undefined,
  frame: number,
) {
  const c = screen.canvas.getContext("2d");
  if (!c) return;
  const off = activity === "disabled";
  c.fillStyle = off ? "#030304" : "#0f1517";
  c.fillRect(0, 0, W, H);
  if (!off) {
    const r = rng(kind.length * 7919 + frame * 104729 + accent.length);
    // window chrome: three dots and a title bar
    c.fillStyle = "rgba(255,255,255,0.06)";
    c.fillRect(0, 0, W, 26);
    ["#e0605a", "#e3b34a", "#5fbf6a"].forEach((col, i) => {
      c.fillStyle = col;
      c.beginPath();
      c.arc(14 + i * 12, 13, 3.5, 0, Math.PI * 2);
      c.fill();
    });
    c.fillStyle = "rgba(255,255,255,0.3)";
    roundRect(c, 60, 10, 90, 6, 3);
    if (kind === "chart") chart(c, accent, r);
    else if (kind === "bars") bars(c, accent, r);
    else if (kind === "cards") cards(c, accent, r);
    else table(c, accent, r);
    if (activity === "error") {
      c.fillStyle = "rgba(200,50,45,0.35)";
      c.fillRect(0, 0, W, H);
      c.fillStyle = "#e5534b";
      roundRect(c, W / 2 - 70, H / 2 - 16, 140, 32, 6);
    }
  }
  screen.texture.needsUpdate = true;
}

/** Screen brightness by state, applied as the material colour. */
export function screenLevel(activity: AgentActivity | undefined) {
  switch (activity) {
    case "working":
      return 1;
    case "queued":
    case "waiting_approval":
      return 0.6;
    case "error":
      return 0.75;
    case "disabled":
      return 0.2;
    default:
      return 0.4;
  }
}
