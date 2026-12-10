"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import type { AgentActivity } from "@/lib/domain/agent-status";
import type { AgentAppearance } from "@/lib/agents/registry";
import { materials } from "@/components/office3d/materials";
import { rng } from "@/components/office3d/textures";
import { Mug } from "@/components/office3d/furniture";
import { Steam } from "@/components/office3d/atmosphere";
import {
  garmentMaterial,
  SHOULDER_X,
  SHOULDER_Y,
  Sleeve,
  TORSO_TOP,
  torsoGeometry,
  type BodyKind,
  type Neckline,
} from "@/components/office3d/body";

/* ------------------------------------------------------------------ */
/* Proportions (metres, character space: hips at origin, facing +z)    */
/* ------------------------------------------------------------------ */

/** Characters are drawn 10% over life size so they read at overview distance. */
export const CHAR_SCALE = 1.1;
const HIP_Y = 0.535 / CHAR_SCALE;
const UPPER_ARM = 0.285;
const FOREARM = 0.255;
const HEAD = { x: 0.08, y: 0.114, z: 0.098 };
const HEAD_PIVOT = 0.075; // neck pivot → head centre

/** Keyboard and desk positions relative to the character root. */
const KEYBOARD = { y: 0.782 / CHAR_SCALE, z: 0.41 / CHAR_SCALE };
const DESK_SURFACE = 0.768 / CHAR_SCALE;
const LAP = HIP_Y + 0.1;
const CHIN = HIP_Y + 0.535;

export type Pose =
  | "idle"
  | "working"
  | "thinking"
  | "error"
  | "disabled"
  | "completed";

/** Map a real backend activity onto a body pose. Nothing here is simulated. */
export function poseFor(
  activity: AgentActivity | undefined,
  justCompleted: boolean,
): Pose {
  if (justCompleted && activity === "idle") return "completed";
  switch (activity) {
    case "working":
      return "working";
    case "queued":
    case "waiting_approval":
      return "thinking";
    case "error":
      return "error";
    case "disabled":
      return "disabled";
    default:
      return "idle";
  }
}

interface PoseTarget {
  torsoPitch: number;
  headPitch: number;
  headRoll: number;
  handL: [number, number, number];
  handR: [number, number, number];
  breath: number;
}

const POSES: Record<Pose, PoseTarget> = {
  idle: {
    torsoPitch: 0.05,
    headPitch: 0.04,
    headRoll: 0,
    handL: [-0.17, DESK_SURFACE + 0.012, 0.3],
    handR: [0.16, DESK_SURFACE + 0.012, 0.31],
    breath: 1,
  },
  working: {
    torsoPitch: 0.15,
    headPitch: 0.2,
    headRoll: 0,
    handL: [-0.085, KEYBOARD.y, KEYBOARD.z],
    handR: [0.085, KEYBOARD.y, KEYBOARD.z],
    breath: 0.8,
  },
  thinking: {
    torsoPitch: -0.03,
    headPitch: -0.07,
    headRoll: 0.09,
    handL: [-0.15, DESK_SURFACE + 0.012, 0.29],
    handR: [0.04, CHIN - 0.025, 0.15],
    breath: 0.9,
  },
  error: {
    torsoPitch: 0.2,
    headPitch: 0.34,
    headRoll: 0,
    handL: [-0.23, DESK_SURFACE + 0.012, 0.27],
    handR: [0.23, DESK_SURFACE + 0.012, 0.27],
    breath: 0.6,
  },
  disabled: {
    torsoPitch: -0.16,
    headPitch: 0.1,
    headRoll: 0.04,
    handL: [-0.11, LAP, 0.22],
    handR: [0.11, LAP, 0.22],
    breath: 0.5,
  },
  completed: {
    torsoPitch: -0.12,
    headPitch: -0.06,
    headRoll: 0,
    handL: [-0.21, DESK_SURFACE + 0.012, 0.24],
    handR: [0.21, DESK_SURFACE + 0.012, 0.24],
    breath: 1.2,
  },
};

/* ------------------------------------------------------------------ */
/* Idle moments: small things an agent does on its own while free      */
/* ------------------------------------------------------------------ */

type IdleAction = "stretch" | "coffee" | "swivel" | "window" | "neighbour";
const IDLE_ACTIONS: IdleAction[] = [
  "stretch",
  "coffee",
  "swivel",
  "window",
  "neighbour",
];
const ACTION_SECONDS: Record<IdleAction, number> = {
  stretch: 4.6,
  coffee: 7,
  swivel: 5.2,
  window: 6,
  neighbour: 5.4,
};
/** Seconds between idle moments: 8–20 s, different for every agent. */
const nextIdleGap = (r: () => number) => 8 + r() * 12;

/** The mug on the desk, in character space (the root is scaled). */
const MUG_REST = new THREE.Vector3(-0.42, 0.75, 0.3).divideScalar(CHAR_SCALE);
const MUG_GRIP = new THREE.Vector3(0.045, 0.05, 0).divideScalar(CHAR_SCALE);
/** The chair's axis sits a little behind the hips. */
const SWIVEL_PIVOT_Z = -0.12 / CHAR_SCALE;
const LAP_L: [number, number, number] = [-0.12, LAP + 0.01, 0.24];
const LAP_R: [number, number, number] = [0.12, LAP + 0.01, 0.24];
const POLE_L = new THREE.Vector3(-0.5, -1, -0.45).normalize();
const POLE_R = new THREE.Vector3(0.5, -1, -0.45).normalize();
const POLE_UP_L = new THREE.Vector3(-1, -0.15, -0.1).normalize();
const POLE_UP_R = new THREE.Vector3(1, -0.15, -0.1).normalize();
/** World direction an agent looks in when it glances out of the window. */
const TO_WINDOW = Math.atan2(-1, 0.3);
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();

const within = (u: number, a: number, b: number) => u >= a && u < b;

/* ------------------------------------------------------------------ */
/* Geometry                                                            */
/* ------------------------------------------------------------------ */

const geoCache = new Map<string, THREE.BufferGeometry>();
function cachedGeo<T extends THREE.BufferGeometry>(
  key: string,
  make: () => T,
): T {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g as T;
}

/** Sculpted head: tapered jaw, flatter face plane, fuller occiput. */
function headGeometry() {
  return cachedGeo("head", () => {
    const g = new THREE.SphereGeometry(1, 48, 36);
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      if (v.y < 0) {
        const t = Math.pow(-v.y, 1.6);
        v.x *= 1 - 0.3 * t;
        if (v.z < 0) v.z *= 1 - 0.35 * t;
      }
      if (v.z > 0.55) v.z = 0.55 + (v.z - 0.55) * 0.55;
      if (v.z < 0 && v.y > -0.2) v.z *= 1.06;
      // cheek bones
      if (v.z > 0.3 && Math.abs(v.y + 0.05) < 0.3) v.x *= 1.03;
      p.setXYZ(i, v.x * HEAD.x, v.y * HEAD.y, v.z * HEAD.z);
    }
    g.computeVertexNormals();
    return g;
  });
}

const capsule = (r: number, len: number) =>
  cachedGeo(`cap-${r}-${len}`, () => new THREE.CapsuleGeometry(r, len, 6, 14));
const sphere = (seg = 20) =>
  cachedGeo(
    `sph-${seg}`,
    () => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75)),
  );

/** Hair shells: partial spheres with low-frequency strand clumps so they read as hair, not helmets. */
function shell(key: string, phiGap: number, thetaLength: number) {
  return cachedGeo(`shell-${key}`, () => {
    const g = new THREE.SphereGeometry(
      1,
      56,
      36,
      Math.PI / 2 + phiGap / 2,
      Math.PI * 2 - phiGap,
      0,
      thetaLength,
    );
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const th = Math.acos(THREE.MathUtils.clamp(v.y, -1, 1));
      const ph = Math.atan2(v.z, v.x);
      const clumps =
        Math.sin(ph * 9 + th * 4) * 0.5 +
        Math.sin(ph * 17 - th * 7) * 0.3 +
        Math.sin(ph * 31 + th * 2) * 0.12;
      const k = 1 + 0.022 * clumps * Math.sin(th);
      p.setXYZ(i, v.x * k, v.y * k, v.z * k);
    }
    g.computeVertexNormals();
    return g;
  });
}

/* ------------------------------------------------------------------ */
/* Materials                                                           */
/* ------------------------------------------------------------------ */

function muted(hex: string, amount = 0.22) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s * (1 - amount), hsl.l * 0.92);
  return c;
}

/**
 * Cool light from the agent's own screen on the face and hands, without a
 * real light: skin facing the screen gets a little blue emission. The
 * direction and strength live in `userData.screenGlow` and are updated per
 * frame by the character.
 */
const SCREEN_TINT = new THREE.Color("#5f93ff");
function withScreenGlow(mat: THREE.MeshPhysicalMaterial) {
  const glow = {
    uScreenDir: { value: new THREE.Vector3(0, -0.3, 1).normalize() },
    uScreenGlow: { value: new THREE.Color(0, 0, 0) },
  };
  mat.userData.screenGlow = glow;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, glow);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vScreenN;",
      )
      .replace(
        "#include <beginnormal_vertex>",
        "#include <beginnormal_vertex>\nvScreenN = normalize(mat3(modelMatrix) * objectNormal);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vScreenN;\nuniform vec3 uScreenDir;\nuniform vec3 uScreenGlow;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uScreenGlow * pow(max(dot(normalize(vScreenN), uScreenDir), 0.0), 1.5);",
      );
  };
  mat.customProgramCacheKey = () => "skin-screen-glow";
}

/** How brightly the screen lights the face, by pose. */
const SCREEN_GLOW: Record<Pose, number> = {
  working: 0.2,
  thinking: 0.12,
  completed: 0.14,
  idle: 0.09,
  error: 0.06,
  disabled: 0,
};

function useCharacterMaterials(a: AgentAppearance) {
  return useMemo(() => {
    const skin = new THREE.MeshPhysicalMaterial({
      color: a.skin,
      roughness: 0.52,
      sheen: 0.35,
      sheenColor: new THREE.Color("#ffb59a"),
      sheenRoughness: 0.5,
    });
    withScreenGlow(skin);
    const hair = new THREE.MeshPhysicalMaterial({
      color: a.hair,
      roughness: 0.48,
      sheen: 0.8,
      sheenColor: new THREE.Color(a.hair).lerp(
        new THREE.Color("#ffffff"),
        0.35,
      ),
      sheenRoughness: 0.35,
    });
    const cloth = new THREE.MeshPhysicalMaterial({
      color: muted(a.shirt),
      roughness: 0.82,
      sheen: 0.6,
      sheenColor: muted(a.shirt).lerp(new THREE.Color("#ffffff"), 0.25),
      sheenRoughness: 0.8,
    });
    const trim = new THREE.MeshStandardMaterial({
      color: muted(a.trim, 0.1),
      roughness: 0.75,
    });
    const pants = new THREE.MeshStandardMaterial({
      color: "#23211f",
      roughness: 0.85,
    });
    const feature = new THREE.MeshStandardMaterial({
      color: new THREE.Color(a.skin).multiplyScalar(0.42),
      roughness: 0.6,
    });
    const lips = new THREE.MeshStandardMaterial({
      color: new THREE.Color(a.skin).lerp(new THREE.Color("#8a3d3a"), 0.35),
      roughness: 0.5,
    });
    const eye = new THREE.MeshPhysicalMaterial({
      color: "#17110f",
      roughness: 0.2,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
    });
    return { skin, hair, cloth, trim, pants, feature, lips, eye };
  }, [a.skin, a.hair, a.shirt, a.trim]);
}

type CharMats = ReturnType<typeof useCharacterMaterials>;

/* ------------------------------------------------------------------ */
/* Parts                                                               */
/* ------------------------------------------------------------------ */

function Face({ mats, female }: { mats: CharMats; female: boolean }) {
  const s = sphere(16);
  const fz = HEAD.z * 0.94;
  return (
    <group>
      {/* nose: a soft bridge and tip */}
      <mesh
        geometry={s}
        material={mats.skin}
        position={[0, -0.006, fz - 0.002]}
        scale={[0.0075, 0.019, 0.0095]}
      />
      <mesh
        geometry={s}
        material={mats.skin}
        position={[0, -0.022, fz + 0.004]}
        scale={[0.0098, 0.0078, 0.0085]}
      />
      {/* eyes with upper lids for a calm, adult expression */}
      {[-1, 1].map((k) => (
        <group key={k} position={[k * 0.028, 0.009, fz - 0.004]}>
          <mesh
            geometry={s}
            material={mats.eye}
            scale={[0.0076, female ? 0.0056 : 0.005, 0.0042]}
          />
          <mesh
            geometry={s}
            material={mats.skin}
            position={[0, 0.0058, 0.0008]}
            scale={[0.0098, 0.0033, 0.0048]}
          />
        </group>
      ))}
      {/* brows */}
      {[-1, 1].map((k) => (
        <mesh
          key={`b${k}`}
          geometry={s}
          material={mats.hair}
          position={[k * 0.029, 0.027, fz - 0.003]}
          rotation={[0, 0, k * (female ? 0.12 : 0.05)]}
          scale={[0.0165, female ? 0.0022 : 0.0032, 0.0042]}
        />
      ))}
      {/* mouth */}
      <mesh
        geometry={s}
        material={mats.lips}
        position={[0, -0.047, fz - 0.011]}
        scale={[0.0145, 0.0036, 0.0055]}
      />
      {/* ears */}
      {[-1, 1].map((k) => (
        <mesh
          key={`e${k}`}
          geometry={s}
          material={mats.skin}
          position={[k * HEAD.x * 0.97, 0.0, -0.004]}
          scale={[0.011, 0.024, 0.016]}
        />
      ))}
    </group>
  );
}

function Hair({
  style,
  mats,
}: {
  style: AgentAppearance["hairStyle"];
  mats: CharMats;
}) {
  const hx = HEAD.x;
  const hy = HEAD.y;
  const hz = HEAD.z;
  const cap = shell("cap", 0, Math.PI * 0.4);
  const back = shell("back", Math.PI * 0.95, Math.PI * 0.66);
  const longBack = shell("long", Math.PI * 0.8, Math.PI * 0.8);
  const curls = useMemo(() => {
    if (style !== "curly") return null;
    const r = rng(41);
    const pts: [number, number, number, number][] = [];
    for (let i = 0; i < 70; i++) {
      const th = Math.acos(1 - r() * 1.2);
      const ph = r() * Math.PI * 2;
      if (Math.sin(ph) > 0.55 && th > 0.75) continue; // keep the face clear
      pts.push([
        Math.sin(th) * Math.cos(ph),
        Math.cos(th),
        Math.sin(th) * Math.sin(ph),
        0.019 + r() * 0.01,
      ]);
    }
    return pts;
  }, [style]);

  switch (style) {
    case "buzz":
      return (
        <group position={[0, 0.004, -0.004]}>
          <mesh
            geometry={cap}
            material={mats.hair}
            scale={[hx * 1.03, hy * 1.02, hz * 1.04]}
          />
          <mesh
            geometry={back}
            material={mats.hair}
            scale={[hx * 1.025, hy * 1.0, hz * 1.03]}
          />
        </group>
      );
    case "short":
      return (
        <group position={[0, 0.008, -0.006]}>
          <mesh
            geometry={cap}
            material={mats.hair}
            scale={[hx * 1.08, hy * 1.12, hz * 1.1]}
            rotation={[-0.12, 0, 0.04]}
          />
          <mesh
            geometry={back}
            material={mats.hair}
            scale={[hx * 1.05, hy * 1.04, hz * 1.06]}
          />
        </group>
      );
    case "curly":
      return (
        <group position={[0, 0.012, -0.008]}>
          <mesh
            geometry={cap}
            material={mats.hair}
            scale={[hx * 1.1, hy * 1.1, hz * 1.1]}
            rotation={[-0.1, 0, 0]}
          />
          <mesh
            geometry={back}
            material={mats.hair}
            scale={[hx * 1.08, hy * 1.04, hz * 1.08]}
          />
          {curls?.map(([x, y, z, r], i) => (
            <mesh
              key={i}
              geometry={sphere(10)}
              material={mats.hair}
              position={[x * hx * 1.1, y * hy * 1.08, z * hz * 1.1]}
              scale={r}
            />
          ))}
        </group>
      );
    case "bun":
      return (
        <group position={[0, 0.006, -0.004]}>
          <mesh
            geometry={cap}
            material={mats.hair}
            scale={[hx * 1.06, hy * 1.06, hz * 1.08]}
            rotation={[-0.16, 0, 0]}
          />
          <mesh
            geometry={back}
            material={mats.hair}
            scale={[hx * 1.05, hy * 1.03, hz * 1.06]}
          />
          <mesh
            geometry={sphere(18)}
            material={mats.hair}
            position={[0, hy * 0.82, -hz * 0.62]}
            scale={[0.045, 0.04, 0.042]}
          />
        </group>
      );
    case "bob":
      return (
        <group position={[0, 0.006, -0.006]}>
          <mesh
            geometry={cap}
            material={mats.hair}
            scale={[hx * 1.12, hy * 1.1, hz * 1.12]}
            rotation={[-0.08, 0, 0.12]}
          />
          <mesh
            geometry={longBack}
            material={mats.hair}
            scale={[hx * 1.2, hy * 1.08, hz * 1.12]}
          />
        </group>
      );
    case "long":
    default:
      return (
        <group position={[0, 0.006, -0.006]}>
          <mesh
            geometry={cap}
            material={mats.hair}
            scale={[hx * 1.1, hy * 1.08, hz * 1.1]}
            rotation={[-0.06, 0, -0.1]}
          />
          <mesh
            geometry={longBack}
            material={mats.hair}
            scale={[hx * 1.16, hy * 1.08, hz * 1.1]}
          />
          <RoundedBox
            args={[0.18, 0.26, 0.05]}
            radius={0.024}
            smoothness={3}
            position={[0, -0.16, -0.06]}
            rotation={[0.12, 0, 0]}
            material={mats.hair}
          />
        </group>
      );
  }
}

function Accessory({
  kind,
  mats,
}: {
  kind: AgentAppearance["accessory"];
  mats: CharMats;
}) {
  const m = materials();
  const fz = HEAD.z * 0.96;
  if (kind === "glasses") {
    return (
      <group position={[0, 0.012, fz + 0.012]}>
        {[-1, 1].map((k) => (
          <mesh key={k} position={[k * 0.031, 0, 0]} material={m.blackMetal}>
            <torusGeometry args={[0.019, 0.0026, 8, 28]} />
          </mesh>
        ))}
        <mesh material={m.blackMetal}>
          <boxGeometry args={[0.024, 0.003, 0.003]} />
        </mesh>
        {[-1, 1].map((k) => (
          <mesh
            key={`t${k}`}
            position={[k * 0.074, 0.002, -0.05]}
            rotation={[0, k * 0.12, 0]}
            material={m.blackMetal}
          >
            <boxGeometry args={[0.003, 0.003, 0.1]} />
          </mesh>
        ))}
      </group>
    );
  }
  if (kind === "beard") {
    return (
      <group>
        <mesh
          geometry={sphere(20)}
          material={mats.hair}
          position={[0, -0.074, 0.042]}
          scale={[0.056, 0.042, 0.052]}
        />
        <mesh
          geometry={sphere(12)}
          material={mats.hair}
          position={[0, -0.032, HEAD.z * 0.93]}
          scale={[0.024, 0.006, 0.008]}
        />
      </group>
    );
  }
  if (kind === "earrings") {
    return (
      <>
        {[-1, 1].map((k) => (
          <mesh
            key={k}
            geometry={sphere(10)}
            material={m.bronze}
            position={[k * HEAD.x * 0.98, -0.03, 0]}
            scale={0.0065}
          />
        ))}
      </>
    );
  }
  if (kind === "headset") {
    return (
      <group>
        <mesh position={[0, 0.02, -0.005]} material={m.blackMetal}>
          <torusGeometry args={[HEAD.x * 1.2, 0.005, 8, 32, Math.PI]} />
        </mesh>
        <mesh
          position={[-HEAD.x * 1.12, 0, -0.004]}
          rotation={[0, 0, Math.PI / 2]}
          material={m.graphite}
        >
          <cylinderGeometry args={[0.028, 0.028, 0.018, 20]} />
        </mesh>
        <mesh
          position={[-HEAD.x * 1.0, -0.05, 0.05]}
          rotation={[0.9, 0, 0.2]}
          material={m.blackMetal}
        >
          <cylinderGeometry args={[0.0025, 0.0025, 0.11, 6]} />
        </mesh>
      </group>
    );
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Garments                                                            */
/* ------------------------------------------------------------------ */

const NECKLINE: Record<AgentAppearance["outfit"], Neckline> = {
  blazer: "v-deep",
  shirt: "v-open",
  hoodie: "crew",
  turtleneck: "high",
  vest: "v-deep",
  cardigan: "v-open",
};

function useGarment(
  kind: BodyKind,
  a: AgentAppearance,
  base: THREE.MeshPhysicalMaterial,
) {
  const mat = useMemo(() => {
    const cloth = muted(a.shirt);
    const inner =
      a.outfit === "shirt" ? new THREE.Color(a.skin) : muted(a.trim, 0.1);
    const lapel =
      a.outfit === "blazer" ? cloth.clone().multiplyScalar(0.72) : null;
    return garmentMaterial(
      kind,
      {
        cloth,
        inner,
        lapel,
        neckline: NECKLINE[a.outfit],
        placket: a.outfit === "cardigan",
      },
      base,
    );
  }, [kind, a.shirt, a.trim, a.skin, a.outfit, base]);
  useEffect(() => () => mat.dispose(), [mat]);
  return mat;
}

/** Collars, hoods and turtlenecks that sit around the neck. */
function NeckDetail({
  outfit,
  mats,
  top,
}: {
  outfit: AgentAppearance["outfit"];
  mats: CharMats;
  top: number;
}) {
  if (outfit === "turtleneck")
    return (
      <mesh position={[0, top + 0.028, 0.004]} material={mats.cloth} castShadow>
        <cylinderGeometry args={[0.046, 0.054, 0.07, 24]} />
      </mesh>
    );
  if (outfit === "hoodie")
    return (
      <group>
        <mesh
          position={[0, top - 0.012, -0.03]}
          rotation={[Math.PI / 2 + 0.42, 0, 0]}
          scale={[1.08, 1, 0.8]}
          material={mats.cloth}
          castShadow
        >
          <torusGeometry args={[0.07, 0.03, 12, 30]} />
        </mesh>
        {[-1, 1].map((k) => (
          <mesh
            key={k}
            position={[k * 0.026, top - 0.11, 0.098]}
            rotation={[-0.15, 0, 0]}
            material={mats.trim}
          >
            <cylinderGeometry args={[0.0028, 0.0028, 0.11, 6]} />
          </mesh>
        ))}
      </group>
    );
  if (outfit === "shirt" || outfit === "vest")
    return (
      <group>
        {[-1, 1].map((k) => (
          <mesh
            key={k}
            position={[k * 0.03, top - 0.014, 0.04]}
            rotation={[0.55, 0, k * 0.75]}
            material={outfit === "vest" ? mats.trim : mats.cloth}
            castShadow
          >
            <boxGeometry args={[0.048, 0.034, 0.005]} />
          </mesh>
        ))}
      </group>
    );
  return null;
}

/* ------------------------------------------------------------------ */
/* Character                                                           */
/* ------------------------------------------------------------------ */

const UP = new THREE.Vector3(0, 1, 0);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpC = new THREE.Vector3();
const tmpM = new THREE.Matrix4();
const ORIGIN = new THREE.Vector3();

/** Analytic two-bone IK: returns the elbow position for a shoulder→hand chain. */
function solveElbow(
  shoulder: THREE.Vector3,
  hand: THREE.Vector3,
  pole: THREE.Vector3,
  out: THREE.Vector3,
) {
  const axis = tmpA.subVectors(hand, shoulder);
  let d = axis.length();
  const max = UPPER_ARM + FOREARM - 0.002;
  if (d > max) {
    axis.multiplyScalar(max / d);
    hand.copy(shoulder).add(axis);
    d = max;
  }
  axis.normalize();
  const x = (UPPER_ARM * UPPER_ARM - FOREARM * FOREARM + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, UPPER_ARM * UPPER_ARM - x * x));
  const bend = tmpB
    .copy(pole)
    .addScaledVector(axis, -pole.dot(axis))
    .normalize();
  return out.copy(shoulder).addScaledVector(axis, x).addScaledVector(bend, h);
}

function placeHand(
  obj: THREE.Object3D,
  wrist: THREE.Vector3,
  elbow: THREE.Vector3,
) {
  tmpC.subVectors(wrist, elbow).normalize();
  obj.position.copy(wrist);
  tmpM.lookAt(ORIGIN, tmpC, UP);
  obj.quaternion.setFromRotationMatrix(tmpM);
  obj.rotateX(0.18);
}

function Hand({
  mats,
  side,
  handRef,
}: {
  mats: CharMats;
  side: -1 | 1;
  handRef: (o: THREE.Group | null) => void;
}) {
  return (
    <group ref={handRef}>
      {/* lookAt points −z along the forearm, so the hand extends towards −z */}
      <RoundedBox
        args={[0.064, 0.024, 0.078]}
        radius={0.011}
        smoothness={3}
        position={[0, 0, -0.05]}
        material={mats.skin}
        castShadow
      />
      <mesh
        geometry={capsule(0.0105, 0.03)}
        material={mats.skin}
        position={[-side * 0.031, -0.002, -0.032]}
        rotation={[Math.PI / 2, 0, -side * 0.5]}
      />
      <mesh
        geometry={capsule(0.019, 0.012)}
        material={mats.skin}
        position={[0, 0, -0.004]}
        rotation={[Math.PI / 2, 0, 0]}
      />
    </group>
  );
}

export interface CharacterProps {
  appearance: AgentAppearance;
  pose: Pose;
  seed: number;
  reducedMotion: boolean;
  /** Turns the chair the agent sits on (radians) when it swivels. */
  onSwivel?: (angle: number) => void;
  /** Which side the nearest colleague sits on (world x sign). */
  neighbour?: 1 | -1;
  /** Keep a mug on the desk that the agent can drink from. */
  mug?: boolean;
}

export function Character({
  appearance,
  pose,
  seed,
  reducedMotion,
  onSwivel,
  neighbour = 1,
  mug = false,
}: CharacterProps) {
  const mats = useCharacterMaterials(appearance);
  const female = ["bob", "long", "bun"].includes(appearance.hairStyle);
  const kind: BodyKind = female ? "female" : "male";
  const torsoGeo = torsoGeometry(kind);
  const garment = useGarment(kind, appearance, mats.cloth);
  const top = TORSO_TOP[kind];
  const sleeveMat = appearance.outfit === "vest" ? mats.trim : mats.cloth;

  const root = useRef<THREE.Group>(null);
  const mugRef = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const chest = useRef<THREE.Mesh>(null);
  const head = useRef<THREE.Group>(null);
  const hands = useRef<(THREE.Group | null)[]>([null, null]);
  const sleeves = useMemo(
    () => [new Sleeve(female), new Sleeve(female)] as const,
    [female],
  );
  useEffect(() => () => sleeves.forEach((sl) => sl.dispose()), [sleeves]);

  const state = useRef({
    torsoPitch: POSES[pose].torsoPitch,
    headPitch: POSES[pose].headPitch,
    headRoll: 0,
    yaw: 0,
    yawTarget: 0,
    pitchJitter: 0,
    nextLook: 0,
    handL: new THREE.Vector3(...POSES[pose].handL),
    handR: new THREE.Vector3(...POSES[pose].handR),
    random: rng(seed),
    glow: SCREEN_GLOW[pose],
    // idle moments and working leans, each agent on its own clock
    action: null as IdleAction | null,
    lastAction: null as IdleAction | null,
    actionStart: 0,
    nextAction: 2 + rng(seed * 97)() * 14,
    swivel: 0,
    hold: 0,
    sip: 0,
    leanUntil: 0,
    nextLean: 3 + rng(seed * 31)() * 6,
    poleL: POLE_L.clone(),
    poleR: POLE_R.clone(),
  });

  useEffect(() => {
    state.current.nextLook = 0;
  }, [pose]);

  const workRef = useRef({
    shL: new THREE.Vector3(),
    shR: new THREE.Vector3(),
    elL: new THREE.Vector3(),
    elR: new THREE.Vector3(),
    hL: new THREE.Vector3(),
    hR: new THREE.Vector3(),
    goalL: new THREE.Vector3(),
    goalR: new THREE.Vector3(),
    grab: new THREE.Vector3(),
    mug: new THREE.Vector3(),
  });

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const s = state.current;
    const work = workRef.current;
    const p = POSES[pose];
    const t = clock.elapsedTime + seed * 3.1;
    const k = reducedMotion ? 1000 : 3.2;

    // targets start from the pose and are bent by the current moment
    let torsoGoal = p.torsoPitch;
    let headGoal = p.headPitch + s.pitchJitter;
    let actionYaw: number | null = null;
    let swivelGoal = 0;
    let holdGoal = 0;
    let sipGoal = 0;
    const goalL = work.goalL.set(...p.handL);
    const goalR = work.goalR.set(...p.handR);
    let poleL = POLE_L;
    let poleR = POLE_R;

    if (pose === "idle" && !reducedMotion) {
      if (!s.action && t > s.nextAction) {
        const options = IDLE_ACTIONS.filter((a) => a !== s.lastAction);
        s.action = options[Math.floor(s.random() * options.length)];
        s.actionStart = t;
      }
      if (s.action) {
        const u = (t - s.actionStart) / ACTION_SECONDS[s.action];
        if (u >= 1) {
          s.lastAction = s.action;
          s.action = null;
          s.nextAction = t + nextIdleGap(s.random);
        } else if (s.action === "stretch") {
          if (within(u, 0.1, 0.72)) {
            goalL.set(-0.21, HIP_Y + 0.9, 0.0);
            goalR.set(0.21, HIP_Y + 0.9, 0.0);
            poleL = POLE_UP_L;
            poleR = POLE_UP_R;
            torsoGoal = -0.2;
            headGoal = -0.24;
            actionYaw = 0;
          }
        } else if (s.action === "coffee" && mug) {
          const grab = work.grab.copy(MUG_REST).add(MUG_GRIP);
          if (u < 0.84) goalL.copy(grab);
          if (within(u, 0.16, 0.84)) holdGoal = 1;
          if (within(u, 0.28, 0.66)) {
            goalL.set(-0.05, CHIN - 0.035, 0.15);
            sipGoal = within(u, 0.36, 0.6) ? 1 : 0;
            headGoal = -0.14;
            torsoGoal = -0.05;
            actionYaw = 0.05;
          }
        } else if (s.action === "swivel") {
          if (within(u, 0.08, 0.92)) {
            goalL.set(...LAP_L);
            goalR.set(...LAP_R);
            torsoGoal = -0.07;
            swivelGoal = Math.sin(((u - 0.08) / 0.84) * Math.PI * 2) * 0.42;
            actionYaw = -swivelGoal * 0.4;
          }
        } else if (s.action === "window" || s.action === "neighbour") {
          if (within(u, 0.1, 0.86)) {
            let turn: number;
            if (s.action === "window") {
              // the desk's heading: this body's heading without the chair's turn
              const body = root.current;
              const deskYaw = body
                ? tmpE.setFromQuaternion(body.getWorldQuaternion(tmpQ), "YXZ").y -
                  s.swivel
                : 0;
              turn = THREE.MathUtils.euclideanModulo(TO_WINDOW - deskYaw + Math.PI, Math.PI * 2) - Math.PI;
              torsoGoal = -0.09;
              headGoal = -0.04;
            } else {
              turn = neighbour * 1.25;
              // a few nods while they talk, a hand that gestures
              headGoal = 0.02 + Math.sin(t * 2.3) * 0.04;
              goalR.y += Math.max(0, Math.sin(t * 1.7)) * 0.05;
            }
            swivelGoal = THREE.MathUtils.clamp(turn * 0.5, -0.6, 0.6);
            actionYaw = THREE.MathUtils.clamp(turn - swivelGoal, -0.85, 0.85);
            goalL.set(...LAP_L);
            if (s.action === "window") goalR.set(...LAP_R);
            else goalR.set(0.2, LAP + 0.12, 0.3);
          }
        }
      }
    } else {
      s.action = null;
      s.nextAction = Math.max(s.nextAction, t + 4 + s.random() * 6);
    }

    // while working: type, and now and then lean in to read the screen
    if (pose === "working" && !reducedMotion) {
      if (t > s.nextLean) {
        s.leanUntil = t + 1.6 + s.random() * 1.8;
        s.nextLean = s.leanUntil + 5 + s.random() * 9;
      }
      if (t < s.leanUntil) {
        torsoGoal += 0.13;
        headGoal += 0.07;
      }
    }

    s.torsoPitch = THREE.MathUtils.damp(s.torsoPitch, torsoGoal, k, dt);
    s.headPitch = THREE.MathUtils.damp(s.headPitch, headGoal, k, dt);
    s.headRoll = THREE.MathUtils.damp(s.headRoll, p.headRoll, k, dt);
    s.swivel = reducedMotion
      ? 0
      : THREE.MathUtils.damp(s.swivel, swivelGoal, 2.2, dt);
    s.hold = THREE.MathUtils.damp(s.hold, holdGoal, 6, dt);
    s.sip = THREE.MathUtils.damp(s.sip, sipGoal, 3, dt);
    onSwivel?.(s.swivel);
    const pk = 1 - Math.exp(-3 * dt);
    s.poleL.lerp(poleL, pk).normalize();
    s.poleR.lerp(poleR, pk).normalize();

    // gaze: unhurried glances while idle or thinking, a steady screen focus while working
    if (!reducedMotion && t > s.nextLook) {
      const calm =
        pose === "working"
          ? 0.12
          : pose === "error" || pose === "disabled"
            ? 0.05
            : 0.42;
      s.yawTarget = (s.random() - 0.5) * 2 * calm;
      s.pitchJitter = (s.random() - 0.5) * (pose === "working" ? 0.06 : 0.12);
      s.nextLook = t + 2.5 + s.random() * 4.5;
    }
    if (reducedMotion) {
      s.yawTarget = 0;
      s.pitchJitter = 0;
    }
    s.yaw = THREE.MathUtils.damp(
      s.yaw,
      actionYaw ?? s.yawTarget,
      reducedMotion ? 1000 : 1.6,
      dt,
    );

    // screen light on the face follows the pose (and the screen's flicker)
    s.glow = THREE.MathUtils.damp(s.glow, SCREEN_GLOW[pose], 2, dt);
    const sg = mats.skin.userData.screenGlow as
      | { uScreenDir: { value: THREE.Vector3 }; uScreenGlow: { value: THREE.Color } }
      | undefined;
    if (sg && root.current) {
      const flicker =
        pose === "working" && !reducedMotion ? 0.9 + 0.1 * Math.sin(t * 7.3) : 1;
      sg.uScreenGlow.value.copy(SCREEN_TINT).multiplyScalar(s.glow * flicker);
      sg.uScreenDir.value.set(0, -0.3, 1).transformDirection(root.current.matrixWorld);
    }

    const breath = reducedMotion ? 0 : Math.sin(t * 1.55) * 0.5 + 0.5;
    if (chest.current)
      chest.current.scale.set(
        1 + breath * 0.007 * p.breath,
        1 + breath * 0.005 * p.breath,
        1 + breath * 0.014 * p.breath,
      );

    if (torso.current)
      torso.current.rotation.x =
        s.torsoPitch + (reducedMotion ? 0 : Math.sin(t * 0.37) * 0.006);
    if (head.current)
      head.current.rotation.set(
        s.headPitch - s.torsoPitch * 0.6,
        s.yaw,
        s.headRoll + (reducedMotion ? 0 : Math.sin(t * 0.23) * 0.015),
        "YXZ",
      );

    s.handL.x = THREE.MathUtils.damp(s.handL.x, goalL.x, k, dt);
    s.handL.y = THREE.MathUtils.damp(s.handL.y, goalL.y, k, dt);
    s.handL.z = THREE.MathUtils.damp(s.handL.z, goalL.z, k, dt);
    s.handR.x = THREE.MathUtils.damp(s.handR.x, goalR.x, k, dt);
    s.handR.y = THREE.MathUtils.damp(s.handR.y, goalR.y, k, dt);
    s.handR.z = THREE.MathUtils.damp(s.handR.z, goalR.z, k, dt);

    work.hL.copy(s.handL);
    work.hR.copy(s.handR);
    // restrained typing — only while a real task is running
    if (pose === "working" && !reducedMotion) {
      work.hL.y += Math.max(0, Math.sin(t * 11.3)) * 0.01;
      work.hL.x += Math.sin(t * 2.1) * 0.011;
      work.hR.y += Math.max(0, Math.sin(t * 12.7 + 1.3)) * 0.01;
      work.hR.x += Math.sin(t * 1.7 + 2) * 0.013;
    }
    if (pose === "thinking" && !reducedMotion)
      work.hR.y += Math.sin(t * 0.9) * 0.004;

    const sp = s.torsoPitch;
    work.shL
      .set(-SHOULDER_X[kind], SHOULDER_Y[kind], -0.012)
      .applyAxisAngle(X_AXIS, sp);
    work.shR
      .set(SHOULDER_X[kind], SHOULDER_Y[kind], -0.012)
      .applyAxisAngle(X_AXIS, sp);
    work.shL.y += HIP_Y;
    work.shR.y += HIP_Y;
    solveElbow(work.shL, work.hL, s.poleL, work.elL);
    solveElbow(work.shR, work.hR, s.poleR, work.elR);
    sleeves[0].update(work.shL, work.elL, work.hL);
    sleeves[1].update(work.shR, work.elR, work.hR);
    const [hl, hr] = hands.current;
    if (hl) placeHand(hl, work.hL, work.elL);
    if (hr) placeHand(hr, work.hR, work.elR);

    // the mug stays on the desk while the chair turns, and travels in the hand
    const cup = mugRef.current;
    if (cup) {
      const c = Math.cos(-s.swivel);
      const sn = Math.sin(-s.swivel);
      const rx = MUG_REST.x;
      const rz = MUG_REST.z - SWIVEL_PIVOT_Z;
      work.mug.set(rx * c + rz * sn, MUG_REST.y, -rx * sn + rz * c + SWIVEL_PIVOT_Z);
      work.grab.copy(work.hL).sub(MUG_GRIP);
      cup.position.lerpVectors(work.mug, work.grab, s.hold);
      cup.rotation.set(-0.7 * s.sip, -s.swivel * (1 - s.hold), 0);
    }
  });

  return (
    <group ref={root} scale={CHAR_SCALE}>
      {/* legs: thighs on the seat, shins down to the floor */}
      {[-1, 1].map((k) => (
        <group key={k}>
          <mesh
            geometry={capsule(0.064, 0.34)}
            material={mats.pants}
            position={[k * 0.095, HIP_Y + 0.05, 0.2]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow
          />
          <mesh
            geometry={capsule(0.05, 0.36)}
            material={mats.pants}
            position={[k * 0.095, 0.27, 0.42]}
            rotation={[0.08, 0, 0]}
            castShadow
          />
          <RoundedBox
            args={[0.09, 0.06, 0.23]}
            radius={0.025}
            smoothness={2}
            position={[k * 0.095, 0.035, 0.47]}
            material={materials().blackMetal}
          />
        </group>
      ))}

      <group ref={torso} position={[0, HIP_Y, 0]}>
        <mesh
          ref={chest}
          geometry={torsoGeo}
          material={garment}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={capsule(0.036, 0.06)}
          material={mats.skin}
          position={[0, top + 0.03, 0.004]}
          castShadow
        />
        <NeckDetail outfit={appearance.outfit} mats={mats} top={top} />
        <group position={[0, top + 0.032, 0.01]}>
          <group ref={head}>
            <group position={[0, HEAD_PIVOT, 0.006]}>
              <mesh geometry={headGeometry()} material={mats.skin} castShadow />
              <Face mats={mats} female={female} />
              <Hair style={appearance.hairStyle} mats={mats} />
              <Accessory kind={appearance.accessory} mats={mats} />
            </group>
          </group>
        </group>
      </group>

      {/* sleeves are rebuilt along the IK chain every frame */}
      <mesh
        geometry={sleeves[0].geometry}
        material={sleeveMat}
        castShadow
        frustumCulled={false}
      />
      <mesh
        geometry={sleeves[1].geometry}
        material={sleeveMat}
        castShadow
        frustumCulled={false}
      />
      <Hand mats={mats} side={-1} handRef={(o) => (hands.current[0] = o)} />
      <Hand mats={mats} side={1} handRef={(o) => (hands.current[1] = o)} />
      {mug && (
        <group ref={mugRef} position={MUG_REST} scale={1 / CHAR_SCALE}>
          <Mug />
          <Steam />
        </group>
      )}
    </group>
  );
}
