import * as THREE from "three";

/**
 * Sculpted body parts built from parametric surfaces rather than stacked
 * primitives: a lofted torso with continuous shoulders and garment colour
 * zones drawn by a small shader patch, and sleeves that bend as one
 * continuous tube (rebuilt in place every frame, no allocation).
 */

export type BodyKind = "male" | "female";
export type Neckline = "v-deep" | "v-open" | "crew" | "high" | "hood";

interface Ring {
  y: number;
  w: number;
  df: number;
  db: number;
  n: number;
}

const RINGS: Record<BodyKind, Ring[]> = {
  male: [
    { y: 0.0, w: 0.158, df: 0.098, db: 0.104, n: 2.3 },
    { y: 0.07, w: 0.162, df: 0.096, db: 0.104, n: 2.4 },
    { y: 0.17, w: 0.154, df: 0.092, db: 0.094, n: 2.4 },
    { y: 0.28, w: 0.168, df: 0.104, db: 0.094, n: 2.6 },
    { y: 0.36, w: 0.186, df: 0.112, db: 0.095, n: 2.8 },
    { y: 0.415, w: 0.2, df: 0.104, db: 0.092, n: 2.9 },
    { y: 0.448, w: 0.196, df: 0.09, db: 0.085, n: 2.6 },
    { y: 0.476, w: 0.16, df: 0.076, db: 0.074, n: 2.3 },
    { y: 0.5, w: 0.098, df: 0.062, db: 0.062, n: 2.1 },
    { y: 0.514, w: 0.058, df: 0.052, db: 0.05, n: 2 },
    { y: 0.52, w: 0.046, df: 0.044, db: 0.044, n: 2 },
  ],
  female: [
    { y: 0.0, w: 0.168, df: 0.1, db: 0.11, n: 2.2 },
    { y: 0.07, w: 0.166, df: 0.096, db: 0.106, n: 2.3 },
    { y: 0.17, w: 0.138, df: 0.086, db: 0.09, n: 2.3 },
    { y: 0.27, w: 0.146, df: 0.104, db: 0.088, n: 2.4 },
    { y: 0.34, w: 0.16, df: 0.118, db: 0.088, n: 2.5 },
    { y: 0.4, w: 0.174, df: 0.1, db: 0.085, n: 2.6 },
    { y: 0.438, w: 0.176, df: 0.086, db: 0.08, n: 2.5 },
    { y: 0.468, w: 0.146, df: 0.072, db: 0.07, n: 2.3 },
    { y: 0.494, w: 0.09, df: 0.058, db: 0.058, n: 2.1 },
    { y: 0.508, w: 0.054, df: 0.048, db: 0.046, n: 2 },
    { y: 0.514, w: 0.042, df: 0.04, db: 0.04, n: 2 },
  ],
};

const smooth = (a: number, b: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

function ringAt(rings: Ring[], y: number): Ring {
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i];
    const b = rings[i + 1];
    if (y >= a.y && y <= b.y) {
      const t = smooth(0, 1, (y - a.y) / (b.y - a.y));
      return {
        y,
        w: a.w + (b.w - a.w) * t,
        df: a.df + (b.df - a.df) * t,
        db: a.db + (b.db - a.db) * t,
        n: a.n + (b.n - a.n) * t,
      };
    }
  }
  return rings[rings.length - 1];
}

export interface TorsoPaint {
  cloth: THREE.Color;
  inner: THREE.Color;
  lapel: THREE.Color | null;
  neckline: Neckline;
  placket: boolean;
}

/** Shoulder height (top of the deltoid line) for the arm roots. */
export const SHOULDER_Y: Record<BodyKind, number> = {
  male: 0.432,
  female: 0.424,
};
export const SHOULDER_X: Record<BodyKind, number> = {
  male: 0.168,
  female: 0.15,
};
export const TORSO_TOP: Record<BodyKind, number> = {
  male: 0.52,
  female: 0.514,
};

const torsoCache = new Map<BodyKind, THREE.BufferGeometry>();

export function torsoGeometry(kind: BodyKind) {
  const hit = torsoCache.get(kind);
  if (hit) return hit;
  const rings = RINGS[kind];
  const top = rings[rings.length - 1].y;
  const H = 34;
  const S = 44;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= H; i++) {
    const y = (i / H) * top;
    const r = ringAt(rings, y);
    for (let j = 0; j <= S; j++) {
      const th = (j / S) * Math.PI * 2;
      const c = Math.cos(th);
      const s = Math.sin(th);
      const e = 2 / r.n;
      const x = Math.sign(c) * Math.pow(Math.abs(c), e) * r.w;
      const d = s >= 0 ? r.df : r.db;
      const z = Math.sign(s) * Math.pow(Math.abs(s), e) * d;
      pos.push(x, y, z);
    }
  }
  for (let i = 0; i < H; i++)
    for (let j = 0; j < S; j++) {
      const a = i * (S + 1) + j;
      const b = a + S + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  // cap the top (hidden by the neck) and bottom (on the seat)
  const capTop = pos.length / 3;
  pos.push(0, top, 0);
  const capBot = capTop + 1;
  pos.push(0, 0, 0);
  for (let j = 0; j < S; j++) {
    idx.push(H * (S + 1) + j, H * (S + 1) + j + 1, capTop);
    idx.push(j + 1, j, capBot);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  torsoCache.set(kind, g);
  return g;
}

/**
 * Garment material for the torso. Necklines, lapels and plackets are drawn
 * in the fragment shader from object-space position, so their edges stay
 * crisp at any distance regardless of mesh density.
 */
export function garmentMaterial(
  kind: BodyKind,
  paint: TorsoPaint,
  base: THREE.MeshPhysicalMaterial,
) {
  const m = base.clone();
  const v = paint.neckline;
  const depth =
    v === "v-deep" ? 0.27 : v === "v-open" ? 0.385 : v === "crew" ? 0.468 : 2;
  const top = TORSO_TOP[kind];
  const uniforms = {
    uInner: { value: paint.inner },
    uLapel: { value: paint.lapel ?? paint.cloth },
    uHasLapel: { value: paint.lapel ? 1 : 0 },
    uDepth: { value: depth },
    uTop: { value: top },
    uSpread: { value: v === "crew" ? 0.11 : 0.088 },
    uPlacket: { value: paint.placket ? 1 : 0 },
  };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObj;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvObj = position;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vObj;
uniform vec3 uInner; uniform vec3 uLapel; uniform float uHasLapel;
uniform float uDepth; uniform float uTop; uniform float uSpread; uniform float uPlacket;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{
  float front = step(0.0, vObj.z);
  float ax = abs(vObj.x);
  float hw = max(0.0, (vObj.y - uDepth) / (uTop - uDepth)) * uSpread;
  float aa = fwidth(ax - hw) * 1.2 + 1e-4;
  float inner = front * (1.0 - smoothstep(-aa, aa, ax - hw)) * step(uDepth, vObj.y);
  float lap = front * uHasLapel * step(uDepth - 0.01, vObj.y) * (1.0 - smoothstep(-aa, aa, ax - hw - 0.032)) * (1.0 - inner);
  float plk = front * uPlacket * step(vObj.y, uDepth) * step(0.03, vObj.y) * (1.0 - smoothstep(0.004, 0.0065, ax));
  diffuseColor.rgb = mix(diffuseColor.rgb, uLapel, lap);
  diffuseColor.rgb = mix(diffuseColor.rgb, uInner, inner);
  diffuseColor.rgb = mix(diffuseColor.rgb, uInner * 0.8, plk);
  // seam shadow along the lapel edge and a softer hem
  float seam = front * uHasLapel * (1.0 - smoothstep(0.0, 0.004, abs(ax - hw - 0.032))) * step(uDepth, vObj.y);
  diffuseColor.rgb *= (1.0 - 0.35 * seam) * (0.88 + 0.12 * smoothstep(0.0, 0.16, vObj.y));
}`,
      );
  };
  m.customProgramCacheKey = () =>
    `garment-${kind}-${v}-${paint.lapel ? 1 : 0}-${paint.placket ? 1 : 0}`;
  return m;
}

/* ------------------------------------------------------------------ */
/* Sleeve tube                                                         */
/* ------------------------------------------------------------------ */

const SAMPLES = 22;
const SIDES = 14;

function sleeveRadius(t: number, female: boolean) {
  const k = female ? 0.88 : 1;
  // shoulder → bicep → elbow → forearm → wrist
  const r =
    t < 0.12
      ? 0.054 - t * 0.05
      : t < 0.46
        ? 0.048 - (t - 0.12) * 0.022
        : t < 0.56
          ? 0.0405
          : t < 0.94
            ? 0.041 - (t - 0.56) * 0.016
            : 0.0352;
  return r * k;
}

export class Sleeve {
  readonly geometry: THREE.BufferGeometry;
  private pos: Float32Array;
  private nor: Float32Array;
  private readonly female: boolean;
  private readonly pts = Array.from(
    { length: SAMPLES },
    () => new THREE.Vector3(),
  );
  private readonly tan = new THREE.Vector3();
  private readonly n = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly d1 = new THREE.Vector3();
  private readonly d2 = new THREE.Vector3();
  private readonly p1 = new THREE.Vector3();
  private readonly p2 = new THREE.Vector3();

  constructor(female: boolean) {
    this.female = female;
    const count = SAMPLES * (SIDES + 1) + 1;
    this.pos = new Float32Array(count * 3);
    this.nor = new Float32Array(count * 3);
    const idx: number[] = [];
    for (let i = 0; i < SAMPLES - 1; i++)
      for (let j = 0; j < SIDES; j++) {
        const a = i * (SIDES + 1) + j;
        const c = a + SIDES + 1;
        idx.push(a, c, a + 1, c, c + 1, a + 1);
      }
    const cap = SAMPLES * (SIDES + 1);
    const last = (SAMPLES - 1) * (SIDES + 1);
    for (let j = 0; j < SIDES; j++) idx.push(last + j, last + j + 1, cap);
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage),
    );
    this.geometry.setAttribute(
      "normal",
      new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage),
    );
    this.geometry.setIndex(idx);
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
  }

  /** Rebuild along shoulder → elbow → wrist with a filleted elbow. */
  update(s: THREE.Vector3, e: THREE.Vector3, w: THREE.Vector3) {
    const { pts, d1, d2, p1, p2 } = this;
    const a = d1.subVectors(e, s).length();
    const bLen = d2.subVectors(w, e).length();
    d1.normalize();
    d2.normalize();
    const fillet = Math.min(0.06, a * 0.3, bLen * 0.3);
    p1.copy(e).addScaledVector(d1, -fillet);
    p2.copy(e).addScaledVector(d2, fillet);
    const L = a + bLen;
    for (let i = 0; i < SAMPLES; i++) {
      const dist = (i / (SAMPLES - 1)) * L;
      const out = pts[i];
      if (dist < a - fillet) out.copy(s).addScaledVector(d1, dist);
      else if (dist > a + fillet) out.copy(e).addScaledVector(d2, dist - a);
      else {
        const t = (dist - (a - fillet)) / (2 * fillet);
        const u = 1 - t;
        out
          .set(0, 0, 0)
          .addScaledVector(p1, u * u)
          .addScaledVector(e, 2 * u * t)
          .addScaledVector(p2, t * t);
      }
    }
    // parallel-transport frames
    const { tan, n, b } = this;
    tan.subVectors(pts[1], pts[0]).normalize();
    n.set(1, 0, 0);
    if (Math.abs(tan.x) > 0.9) n.set(0, 0, 1);
    n.addScaledVector(tan, -n.dot(tan)).normalize();
    for (let i = 0; i < SAMPLES; i++) {
      if (i > 0) {
        tan
          .subVectors(pts[Math.min(i + 1, SAMPLES - 1)], pts[i - 1])
          .normalize();
        n.addScaledVector(tan, -n.dot(tan)).normalize();
      }
      b.crossVectors(tan, n);
      const r = sleeveRadius(i / (SAMPLES - 1), this.female);
      for (let j = 0; j <= SIDES; j++) {
        const phi = (j / SIDES) * Math.PI * 2;
        const cx = Math.cos(phi);
        const cy = Math.sin(phi);
        const nx = n.x * cx + b.x * cy;
        const ny = n.y * cx + b.y * cy;
        const nz = n.z * cx + b.z * cy;
        const k = (i * (SIDES + 1) + j) * 3;
        this.pos[k] = pts[i].x + nx * r;
        this.pos[k + 1] = pts[i].y + ny * r;
        this.pos[k + 2] = pts[i].z + nz * r;
        this.nor[k] = nx;
        this.nor[k + 1] = ny;
        this.nor[k + 2] = nz;
      }
    }
    const cap = SAMPLES * (SIDES + 1) * 3;
    const end = pts[SAMPLES - 1];
    this.pos[cap] = end.x;
    this.pos[cap + 1] = end.y;
    this.pos[cap + 2] = end.z;
    this.nor[cap] = tan.x;
    this.nor[cap + 1] = tan.y;
    this.nor[cap + 2] = tan.z;
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.normal.needsUpdate = true;
  }

  dispose() {
    this.geometry.dispose();
  }
}
