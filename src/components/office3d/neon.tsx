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
const PX = 1024;

/** The bag from the site's logo (components/layout/logo.tsx, 32-unit box). */
const BAG = "M10.5 12.5h11l-1 9.2a2 2 0 0 1-2 1.8h-5a2 2 0 0 1-2-1.8z";
const HANDLE = "M13.2 12.5v-1a2.8 2.8 0 0 1 5.6 0v1";

/**
 * Paint a neon tube: a wide soft halo, the coloured glass, then the pale hot
 * core. `draw` adds the path (stroke) or text (fill) for each pass.
 */
function tubePasses(
  g: CanvasRenderingContext2D,
  draw: (g: CanvasRenderingContext2D, pass: "halo" | "glass" | "core") => void,
) {
  g.save();
  g.shadowColor = BRAND;
  g.shadowBlur = 34;
  g.strokeStyle = g.fillStyle = BRAND;
  g.globalAlpha = 0.8;
  draw(g, "halo");
  g.restore();
  g.save();
  g.shadowColor = BRAND;
  g.shadowBlur = 8;
  // a touch deeper than the brand swatch: tone mapping lifts bright glass
  // towards white, so on screen it lands back on the brand green
  g.strokeStyle = g.fillStyle = "#74ba26";
  draw(g, "glass");
  g.restore();
  g.save();
  g.strokeStyle = g.fillStyle = "#e2ffb4";
  g.globalAlpha = 0.3;
  draw(g, "core");
  g.restore();
}

function paintSign(c: HTMLCanvasElement) {
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, c.width, c.height);
  g.lineCap = "round";
  g.lineJoin = "round";
  const scale = c.height / 32; // the logo's 32-unit box fills the height
  // bag icon on the left, drawn from the logo's own SVG paths
  tubePasses(g, (g, pass) => {
    g.save();
    g.translate(-4 * scale, 0);
    g.scale(scale, scale);
    g.lineWidth = pass === "core" ? 0.45 : pass === "glass" ? 1.2 : 1.6;
    g.stroke(new Path2D(BAG));
    g.stroke(new Path2D(HANDLE));
    g.beginPath();
    g.arc(16, 17.8, 1.5, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  });
  // the word, a light weight so each stroke reads as one glass tube
  const size = Math.round(c.height * 0.42);
  g.font = `300 ${size}px "Inter Tight Variable", system-ui, sans-serif`;
  g.textBaseline = "middle";
  const x = c.height * 0.88;
  const y = c.height * 0.55;
  tubePasses(g, (g, pass) => {
    if (pass === "core") {
      // thinner highlight down the middle of each stroke
      g.lineWidth = 1.2;
      g.strokeText("Команда", x, y);
    } else {
      g.lineWidth = pass === "halo" ? 6 : 2;
      g.strokeText("Команда", x, y);
      g.fillText("Команда", x, y);
    }
  });
}

/** Mean time between the sign's flickers, in seconds (≈ every two minutes). */
const FLICKER_EVERY = 120;

/**
 * Neon sign on the back wall: the logo's bag and «Команда» in green glass
 * tube on clear standoffs, a faint green spill on the wall around it, and an
 * uneven little flicker every couple of minutes, as real neon does.
 */
export function NeonSign({ reduced }: { reduced: boolean }) {
  const n = neon();
  const invalidate = useThree((s) => s.invalidate);
  const { texture, glass, wash } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = PX;
    c.height = Math.round((PX * SIGN_H) / SIGN_W);
    paintSign(c);
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const glass = new THREE.MeshBasicMaterial({
      map: texture,
      color: new THREE.Color("#ffffff").multiplyScalar(1.25),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const wash = spill(n.soft, 0.55);
    return { texture, glass, wash };
  }, [n.soft]);

  // repaint once the display font has loaded
  useEffect(() => {
    let live = true;
    document.fonts
      ?.load('300 120px "Inter Tight Variable"')
      .then(() => {
        if (!live) return;
        paintSign(texture.image as HTMLCanvasElement);
        texture.needsUpdate = true;
        invalidate();
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [texture, invalidate]);

  // the flicker: a few uneven dips over ~0.8 s, then steady for minutes
  const base = useRef({ glass: glass.color.clone(), wash: wash.color.clone() });
  useEffect(() => {
    if (reduced) return;
    let timer: ReturnType<typeof setTimeout>;
    let raf = 0;
    const set = (k: number) => {
      glass.color.copy(base.current.glass).multiplyScalar(k);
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
  }, [reduced, glass, wash, invalidate]);

  return (
    <group>
      {/* the spill the glass throws on the wall */}
      <mesh position={[0, 0, -0.035]} material={wash} renderOrder={2}>
        <planeGeometry args={[SIGN_W * 1.9, SIGN_H * 3.2]} />
      </mesh>
      <mesh material={glass} renderOrder={3}>
        <planeGeometry args={[SIGN_W, SIGN_H]} />
      </mesh>
    </group>
  );
}
