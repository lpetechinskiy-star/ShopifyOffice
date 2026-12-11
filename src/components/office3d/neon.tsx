"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ROOM } from "@/components/office3d/layout";

/**
 * Brand-green neon, the accent of the room: a hidden cove line round the
 * ceiling, the strip under the bookshelves (see Shelving), the halo behind the
 * TV and a neon sign on the back wall. Main light stays warm; green is only
 * ever a thin line plus a faint spill on the nearest surface.
 */

/** --brand: oklch(0.79 0.155 128) ≈ #9ecd58, the «Новая миссия» button. */
export const BRAND = "#9ecd58";
const H = ROOM.height;
const W = ROOM.maxX - ROOM.minX;

let cache: ReturnType<typeof createShared> | null = null;

function gradientTexture(
  w: number,
  h: number,
  paint: (g: CanvasRenderingContext2D) => void,
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function spill(map: THREE.Texture, strength: number) {
  return new THREE.MeshBasicMaterial({
    map,
    color: new THREE.Color(BRAND).multiplyScalar(strength),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
}

function createShared() {
  // light falling from a cove: bright along the top edge, gone in a metre
  const down = gradientTexture(4, 128, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.18, "rgba(255,255,255,0.5)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 128);
  });
  const soft = gradientTexture(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.45, "rgba(255,255,255,0.35)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });
  return {
    /** The lit tube: saturated green over 1.0, so the bloom pass catches it. */
    tube: new THREE.MeshBasicMaterial({
      color: new THREE.Color(BRAND).multiplyScalar(2.4),
      toneMapped: false,
    }),
    coveWash: spill(down, 0.09),
    shelfWash: spill(down, 0.075),
    soft,
  };
}

export function neon() {
  if (!cache) cache = createShared();
  return cache;
}

/* ------------------------------------------------------------------ */
/* Ceiling cove                                                        */
/* ------------------------------------------------------------------ */

/**
 * A dropped soffit runs round the back and right walls 15 cm from the wall;
 * the LED line sits on top of its lip, out of sight from below, and washes
 * the top of the wall green.
 */
export function CeilingCove({ lip }: { lip: THREE.Material }) {
  const n = neon();
  const geo = useMemo(() => {
    const len = ROOM.frontZ - ROOM.backZ;
    const zMid = (ROOM.backZ + ROOM.frontZ) / 2;
    const at = (g: THREE.BufferGeometry, x: number, y: number, z: number) =>
      g.translate(x, y, z);
    const lipGeo = mergeGeometries([
      at(new THREE.BoxGeometry(W, 0.07, 0.03), 0, H - 0.17, ROOM.backZ + 0.18),
      at(new THREE.BoxGeometry(W, 0.02, 0.18), 0, H - 0.2, ROOM.backZ + 0.09),
      at(
        new THREE.BoxGeometry(0.03, 0.07, len),
        ROOM.maxX - 0.18,
        H - 0.17,
        zMid,
      ),
      at(
        new THREE.BoxGeometry(0.18, 0.02, len),
        ROOM.maxX - 0.09,
        H - 0.2,
        zMid,
      ),
    ])!;
    const tubeGeo = mergeGeometries([
      at(
        new THREE.BoxGeometry(W, 0.012, 0.012),
        0,
        H - 0.13,
        ROOM.backZ + 0.15,
      ),
      at(
        new THREE.BoxGeometry(0.012, 0.012, len),
        ROOM.maxX - 0.15,
        H - 0.13,
        zMid,
      ),
    ])!;
    const washGeo = mergeGeometries([
      at(new THREE.PlaneGeometry(W, 0.75), 0, H - 0.57, ROOM.backZ + 0.012),
      at(
        new THREE.PlaneGeometry(len, 0.75).rotateY(-Math.PI / 2),
        ROOM.maxX - 0.05,
        H - 0.57,
        zMid,
      ),
    ])!;
    return { lipGeo, tubeGeo, washGeo };
  }, []);
  return (
    <group>
      <mesh geometry={geo.lipGeo} material={lip} castShadow={false} />
      <mesh geometry={geo.tubeGeo} material={n.tube} />
      <mesh geometry={geo.washGeo} material={n.coveWash} renderOrder={2} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Neon sign                                                           */
/* ------------------------------------------------------------------ */

const SIGN_W = 1.5;
const SIGN_H = 0.5;
/** Dark backing panel: the green reads against it from across the room. */
const PANEL_W = 1.66;
const PANEL_H = 0.62;
const PX = 2048;

/** The bag from the site's logo (components/layout/logo.tsx, 32-unit box). */
const BAG = "M10.5 12.5h11l-1 9.2a2 2 0 0 1-2 1.8h-5a2 2 0 0 1-2-1.8z";
const HANDLE = "M13.2 12.5v-1a2.8 2.8 0 0 1 5.6 0v1";
const WORD = "Команда";
const FONT = '"Inter Tight Variable", system-ui, sans-serif';

/**
 * Lay out the sign: the logo's bag on the left, then the word. `draw` is
 * called once per element with the context already placed; `widen` thickens
 * every stroke (the halo is the tube drawn fatter and blurred).
 */
function layoutSign(
  c: HTMLCanvasElement,
  g: CanvasRenderingContext2D,
  widen: number,
  core = false,
) {
  g.lineCap = "round";
  g.lineJoin = "round";
  const scale = c.height / 32; // the logo's 32-unit box fills the height
  g.save();
  g.translate(-4 * scale, 0);
  g.scale(scale, scale);
  g.lineWidth = core ? 0.45 : 1.5 + widen / scale;
  g.stroke(new Path2D(BAG));
  g.stroke(new Path2D(HANDLE));
  g.beginPath();
  g.arc(16, 17.8, 1.5, 0, Math.PI * 2);
  g.stroke();
  g.restore();
  // a medium weight, filled and stroked round: one even, rounded tube; the
  // core is the same word in a hairline weight, which runs down its middle
  const size = Math.round(c.height * 0.46);
  g.font = `${core ? 200 : 500} ${size}px ${FONT}`;
  g.textBaseline = "middle";
  const x = c.height * 0.86;
  const y = c.height * 0.54;
  if (!core) {
    g.lineWidth = size * 0.05 + widen;
    g.strokeText(WORD, x, y);
  }
  g.fillText(WORD, x, y);
}

/** The glass itself: crisp edges, deep green, a pale hot line inside. */
function paintTube(c: HTMLCanvasElement) {
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, c.width, c.height);
  g.save();
  // a touch deeper than the brand swatch: tone mapping lifts bright glass
  // towards white, so on screen it lands back on the brand green
  g.strokeStyle = g.fillStyle = "#62ad18";
  layoutSign(c, g, 0);
  g.restore();
  g.save();
  // the hot core, kept inside the glass
  g.globalCompositeOperation = "source-atop";
  g.strokeStyle = g.fillStyle = "#d9ffa6";
  g.globalAlpha = 0.45;
  g.shadowColor = "#d9ffa6";
  g.shadowBlur = c.height * 0.012;
  layoutSign(c, g, 0, true);
  g.restore();
}

/** The glow round the glass: the tube drawn wide and soft. */
function paintHalo(c: HTMLCanvasElement) {
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, c.width, c.height);
  g.save();
  g.strokeStyle = g.fillStyle = BRAND;
  g.shadowColor = BRAND;
  g.shadowBlur = c.height * 0.09;
  g.globalAlpha = 0.55;
  layoutSign(c, g, c.height * 0.03);
  g.restore();
}

/** Mean time between the sign's flickers, in seconds (≈ every two minutes). */
const FLICKER_EVERY = 120;

/**
 * Neon sign on the back wall: the logo's bag and «Команда» in green glass
 * tube on a dark backing panel, so it reads from across the room; a soft
 * halo round the glass, a faint spill on the wall, and an uneven little
 * flicker every couple of minutes, as real neon does.
 */
export function NeonSign({ reduced }: { reduced: boolean }) {
  const n = neon();
  const invalidate = useThree((s) => s.invalidate);
  const { tube, halo, glass, glow, wash, panel } = useMemo(() => {
    const canvas = (paint: (c: HTMLCanvasElement) => void) => {
      const c = document.createElement("canvas");
      c.width = PX;
      c.height = Math.round((PX * SIGN_H) / SIGN_W);
      paint(c);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 16;
      return t;
    };
    const tube = canvas(paintTube);
    const halo = canvas(paintHalo);
    const additive = (map: THREE.Texture, k: number) =>
      new THREE.MeshBasicMaterial({
        map,
        color: new THREE.Color("#ffffff").multiplyScalar(k),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
    // the glass is bright enough to catch the bloom; the halo stays soft
    const glass = additive(tube, 1.75);
    const glow = additive(halo, 0.75);
    const wash = spill(n.soft, 0.3);
    const panel = new THREE.MeshStandardMaterial({
      color: "#121412",
      roughness: 0.62,
      metalness: 0.05,
    });
    return { tube, halo, glass, glow, wash, panel };
  }, [n.soft]);

  // repaint once the display font has loaded
  useEffect(() => {
    let live = true;
    document.fonts
      ?.load(`500 120px ${FONT}`)
      .then(() => document.fonts.load(`200 120px ${FONT}`))
      .then(() => {
        if (!live) return;
        paintTube(tube.image as HTMLCanvasElement);
        paintHalo(halo.image as HTMLCanvasElement);
        tube.needsUpdate = true;
        halo.needsUpdate = true;
        invalidate();
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [tube, halo, invalidate]);

  // the flicker: a few uneven dips over ~0.8 s, then steady for minutes
  const base = useRef({
    glass: glass.color.clone(),
    glow: glow.color.clone(),
    wash: wash.color.clone(),
  });
  useEffect(() => {
    if (reduced) return;
    let timer: ReturnType<typeof setTimeout>;
    let raf = 0;
    const set = (k: number) => {
      glass.color.copy(base.current.glass).multiplyScalar(k);
      glow.color.copy(base.current.glow).multiplyScalar(k);
      wash.color.copy(base.current.wash).multiplyScalar(k);
      invalidate();
    };
    const flicker = () => {
      const start = performance.now();
      // a short irregular pattern of (time ms, brightness) steps
      const steps = [
        [0, 0.25],
        [60, 1],
        [140, 0.45],
        [190, 0.9],
        [320, 0.3],
        [380, 1],
        [620, 0.7],
        [700, 1],
      ];
      const tick = () => {
        const t = performance.now() - start;
        let k = 1;
        for (const [at, v] of steps) if (t >= at) k = v;
        set(k);
        if (t < 760) raf = requestAnimationFrame(tick);
        else set(1);
      };
      tick();
      schedule();
    };
    const schedule = () => {
      const s = FLICKER_EVERY * (0.6 + Math.random() * 0.8);
      timer = setTimeout(flicker, s * 1000);
    };
    schedule();
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      set(1);
    };
  }, [reduced, glass, glow, wash, invalidate]);

  // the group sits 7 cm proud of the wall; the panel stands off it by 2 cm
  return (
    <group>
      {/* a faint spill on the wall round the panel */}
      <mesh position={[0, 0, -0.066]} material={wash} renderOrder={2}>
        <planeGeometry args={[PANEL_W * 1.7, PANEL_H * 2.6]} />
      </mesh>
      <mesh position={[0, 0, -0.05]} material={panel} receiveShadow>
        <boxGeometry args={[PANEL_W, PANEL_H, 0.03]} />
      </mesh>
      <mesh position={[0, 0, -0.012]} material={glow} renderOrder={3}>
        <planeGeometry args={[SIGN_W, SIGN_H]} />
      </mesh>
      <mesh material={glass} renderOrder={4}>
        <planeGeometry args={[SIGN_W, SIGN_H]} />
      </mesh>
    </group>
  );
}
