"use client";

import { forwardRef, useMemo } from "react";
import * as THREE from "three";
import { RoundedBox } from "@react-three/drei";
import { DESK } from "@/components/office3d/layout";
import { materials } from "@/components/office3d/materials";
import { BOOK_COLORS, rng } from "@/components/office3d/textures";
import { LIVE, NO_MERGE } from "@/components/office3d/static-merge";
import { ContactBlob } from "@/components/office3d/contact";

/**
 * Workstation furniture. The desk faces the camera: its front panel carries
 * the name plate (DOM overlay) and a warm LED reveal under the top.
 */
export function Desk() {
  const m = materials();
  const { width: W, depth: D, height: H, top: T } = DESK;
  return (
    <group>
      <RoundedBox
        args={[W, T, D]}
        radius={0.012}
        smoothness={3}
        position={[0, H - T / 2, 0]}
        material={m.deskWood}
        castShadow
        receiveShadow
      />
      {/* front modesty panel, recessed */}
      <RoundedBox
        args={[W - 0.06, H - 0.16, 0.04]}
        radius={0.01}
        smoothness={2}
        position={[0, (H - 0.16) / 2 + 0.1, D / 2 - 0.06]}
        material={m.lacquer}
        castShadow
        receiveShadow
      />
      {/* side panels */}
      {[-1, 1].map((s) => (
        <RoundedBox
          key={s}
          args={[0.045, H - T, D - 0.04]}
          radius={0.008}
          smoothness={2}
          position={[s * (W / 2 - 0.035), (H - T) / 2, 0]}
          material={m.lacquer}
          castShadow
          receiveShadow
        />
      ))}
      {/* Warm LED reveal under the top edge: one flat, untextured strip
          standing 6 mm proud of the panel (no shared depth, so no z-fighting),
          tall enough to stay a solid line at a distance, and a soft wash on
          the panel below it instead of a hairline that breaks into dots. */}
      <mesh
        position={[0, H - T - 0.011, PANEL_FRONT + 0.006]}
        material={m.warmLight}
      >
        <planeGeometry args={[W - 0.14, 0.014]} />
      </mesh>
      <mesh
        position={[0, H - T - 0.018 - WASH_H / 2, PANEL_FRONT + 0.003]}
        material={ledWash()}
        geometry={washGeometry(W - 0.14)}
      />
      {/* thin bronze kick line along the modesty panel */}
      <mesh position={[0, 0.07, PANEL_FRONT + 0.004]} material={m.bronze}>
        <planeGeometry args={[W - 0.16, 0.01]} />
      </mesh>
      <ContactBlob width={W + 0.35} depth={D + 0.3} />
    </group>
  );
}

/** Front face of the recessed modesty panel (desk space). */
const PANEL_FRONT = DESK.depth / 2 - 0.04;
const WASH_H = 0.16;

let wash: THREE.MeshBasicMaterial | null = null;
/** The LED's light on the panel: warm, fading downwards, added (glow). */
function ledWash() {
  wash ??= new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  return wash;
}
const washes = new Map<number, THREE.BufferGeometry>();
function washGeometry(width: number) {
  let g = washes.get(width);
  if (!g) {
    g = new THREE.PlaneGeometry(width, WASH_H);
    const pos = g.getAttribute("position");
    const warm = new THREE.Color("#ffb070");
    const colors: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const top = pos.getY(i) > 0 ? 0.32 : 0;
      colors.push(warm.r * top, warm.g * top, warm.b * top);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    washes.set(width, g);
  }
  return g;
}

const leathers = new Map<string, THREE.Material>();
/** One leather material per colour, shared by every chair of that colour. */
function leatherOf(color: string) {
  let mat = leathers.get(color);
  if (!mat) {
    const l = materials().leather.clone();
    l.color = new THREE.Color(color);
    leathers.set(color, (mat = l));
  }
  return mat;
}

/**
 * Office chair. It turns with its person: the station marks its seat group
 * rigid, so all six chairs are drawn together (see StaticMerge).
 */
export function Chair({ color = "#2a2522" }: { color?: string }) {
  const m = materials();
  const leather = leatherOf(color);
  return (
    <>
      <RoundedBox
        args={[0.52, 0.09, 0.5]}
        radius={0.04}
        smoothness={3}
        position={[0, 0.48, 0]}
        material={leather}
        castShadow
      />
      <RoundedBox
        args={[0.5, 0.66, 0.09]}
        radius={0.045}
        smoothness={3}
        position={[0, 0.9, -0.25]}
        rotation={[-0.1, 0, 0]}
        material={leather}
        castShadow
      />
      <mesh position={[0, 0.25, 0]} material={m.blackMetal}>
        <cylinderGeometry args={[0.025, 0.03, 0.42, 12]} />
      </mesh>
      {Array.from({ length: 5 }, (_, i) => (
        <mesh
          key={i}
          position={[
            Math.cos((i / 5) * Math.PI * 2) * 0.17,
            0.05,
            Math.sin((i / 5) * Math.PI * 2) * 0.17,
          ]}
          rotation={[0, -(i / 5) * Math.PI * 2, 0]}
          material={m.blackMetal}
        >
          <boxGeometry args={[0.34, 0.03, 0.04]} />
        </mesh>
      ))}
    </>
  );
}

/**
 * Laptop facing the agent (keyboard towards −z). The screen and the small
 * mark on the lid are separate meshes so the scene can light them by state.
 */
export const Laptop = forwardRef<
  THREE.Group,
  { screenMaterial: THREE.Material; markMaterial: THREE.Material }
>(function Laptop({ screenMaterial, markMaterial }, ref) {
  const m = materials();
  const open = 1.85; // radians from closed
  return (
    <group ref={ref}>
      <RoundedBox
        args={[0.34, 0.014, 0.235]}
        radius={0.0068}
        smoothness={4}
        position={[0, 0.007, 0]}
        material={m.darkAluminium}
        castShadow
        receiveShadow
      />
      <mesh
        position={[0, 0.0145, -0.03]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={m.graphite}
      >
        <planeGeometry args={[0.29, 0.1]} />
      </mesh>
      <group position={[0, 0.014, 0.115]} rotation={[open - Math.PI / 2, 0, 0]}>
        <RoundedBox
          args={[0.34, 0.225, 0.007]}
          radius={0.0034}
          smoothness={4}
          position={[0, 0.1125, 0]}
          material={m.brushedMetal}
          castShadow
        />
        <mesh
          position={[0, 0.1135, -0.0041]}
          rotation={[0, Math.PI, 0]}
          material={screenMaterial}
        >
          <planeGeometry args={[0.326, 0.208]} />
        </mesh>
        <mesh position={[0, 0.118, 0.0042]} material={markMaterial}>
          <circleGeometry args={[0.012, 24]} />
        </mesh>
      </group>
    </group>
  );
});

export function Mug({ color = "#d9d2c6" }: { color?: string }) {
  const mat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.35,
        clearcoat: 0.5,
      }),
    [color],
  );
  return (
    <group>
      <mesh position={[0, 0.045, 0]} material={mat} castShadow>
        <cylinderGeometry args={[0.035, 0.032, 0.09, 24, 1, true]} />
      </mesh>
      <mesh
        position={[0, 0.002, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={mat}
      >
        <circleGeometry args={[0.032, 24]} />
      </mesh>
      <mesh
        position={[0.04, 0.048, 0]}
        rotation={[0, 0, Math.PI / 2]}
        material={mat}
      >
        <torusGeometry args={[0.02, 0.006, 8, 16, Math.PI]} />
      </mesh>
    </group>
  );
}

export function Notebook({ color = "#2f3438" }: { color?: string }) {
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ color, roughness: 0.7 }),
    [color],
  );
  const m = materials();
  return (
    <group>
      <RoundedBox
        args={[0.17, 0.014, 0.23]}
        radius={0.003}
        smoothness={2}
        position={[0, 0.007, 0]}
        material={mat}
        castShadow
      />
      <mesh position={[0.086, 0.007, 0]} material={m.paper}>
        <boxGeometry args={[0.002, 0.01, 0.22]} />
      </mesh>
    </group>
  );
}

/** Desk monitor seen from the side so its content reads from the camera. */
export const Monitor = forwardRef<
  THREE.Group,
  { screenMaterial: THREE.Material }
>(function Monitor({ screenMaterial }, ref) {
  const m = materials();
  return (
    <group ref={ref}>
      <mesh position={[0, 0.006, 0]} material={m.darkAluminium} castShadow>
        <boxGeometry args={[0.2, 0.012, 0.16]} />
      </mesh>
      <mesh position={[0, 0.16, -0.03]} material={m.darkAluminium} castShadow>
        <boxGeometry args={[0.04, 0.3, 0.015]} />
      </mesh>
      <RoundedBox
        args={[0.56, 0.33, 0.022]}
        radius={0.0105}
        smoothness={4}
        position={[0, 0.34, 0]}
        material={m.blackMetal}
        castShadow
      />
      {/* a thin 6 mm bezel; the glass sheen is in the screen material */}
      <mesh position={[0, 0.34, 0.0116]} material={screenMaterial}>
        <planeGeometry args={[0.548, 0.318]} />
      </mesh>
    </group>
  );
});

/* ── Role props ──────────────────────────────────────────────────────── */

export function Parcels() {
  const m = materials();
  const boxes: [number, number, number, number, number, number][] = [
    [0, 0.06, 0, 0.26, 0.12, 0.2],
    [0.02, 0.17, 0.01, 0.2, 0.1, 0.16],
    [-0.01, 0.255, -0.005, 0.14, 0.07, 0.12],
  ];
  return (
    <group>
      {boxes.map(([x, y, z, w, h, d], i) => (
        <group key={i} position={[x, y, z]} rotation={[0, (i - 1) * 0.12, 0]}>
          <mesh material={m.cardboard} castShadow receiveShadow>
            <boxGeometry args={[w, h, d]} />
          </mesh>
          <mesh
            position={[0, h / 2 + 0.001, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            material={m.tape}
          >
            <planeGeometry args={[w * 1.001, 0.04]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function Calculator() {
  const m = materials();
  return (
    <group>
      <RoundedBox
        args={[0.1, 0.014, 0.15]}
        radius={0.006}
        smoothness={2}
        position={[0, 0.007, 0]}
        material={m.graphite}
        castShadow
      />
      <mesh position={[0, 0.0145, -0.045]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.08, 0.03]} />
        <meshStandardMaterial
          color="#8da081"
          emissive="#2f3a2a"
          roughness={0.4}
        />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => (
        <mesh
          key={i}
          position={[
            -0.03 + (i % 3) * 0.03,
            0.016,
            -0.01 + Math.floor(i / 3) * 0.022,
          ]}
          material={m.ceramicLight}
        >
          <boxGeometry args={[0.022, 0.004, 0.016]} />
        </mesh>
      ))}
      {/* coin stack */}
      {Array.from({ length: 6 }, (_, i) => (
        <mesh
          key={`c${i}`}
          position={[0.11, 0.004 + i * 0.006, 0.03]}
          material={m.bronze}
        >
          <cylinderGeometry args={[0.018, 0.018, 0.005, 20]} />
        </mesh>
      ))}
    </group>
  );
}

export function RingLight({ active }: { active: boolean }) {
  const m = materials();
  return (
    <group>
      <mesh position={[0, 0.005, 0]} material={m.blackMetal}>
        <cylinderGeometry args={[0.06, 0.07, 0.01, 20]} />
      </mesh>
      <mesh position={[0, 0.2, 0]} material={m.blackMetal}>
        <cylinderGeometry args={[0.006, 0.006, 0.4, 8]} />
      </mesh>
      {/* the ring swaps its material with the agent's state: never merged */}
      <mesh
        position={[0, 0.44, 0]}
        material={active ? m.coolLight : m.ceramicLight}
        userData={NO_MERGE}
      >
        <torusGeometry args={[0.085, 0.012, 12, 40]} />
      </mesh>
      <mesh position={[0, 0.44, 0.005]} material={m.blackMetal}>
        <boxGeometry args={[0.045, 0.085, 0.008]} />
      </mesh>
    </group>
  );
}

export function ShoppingBag() {
  const m = materials();
  const paper = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#c8b59a", roughness: 0.85 }),
    [],
  );
  return (
    <group>
      <mesh position={[0, 0.11, 0]} material={paper} castShadow>
        <boxGeometry args={[0.2, 0.22, 0.09]} />
      </mesh>
      <mesh position={[0, 0.235, 0]} material={m.blackMetal}>
        <torusGeometry args={[0.04, 0.004, 6, 20, Math.PI]} />
      </mesh>
      <mesh position={[0, 0.12, 0.0455]} material={m.brandMark}>
        <circleGeometry args={[0.025, 24]} />
      </mesh>
    </group>
  );
}

export function Magnifier() {
  const m = materials();
  return (
    <group rotation={[0, 0.6, 0]}>
      <mesh
        position={[0, 0.008, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={m.bronze}
      >
        <torusGeometry args={[0.045, 0.006, 10, 32]} />
      </mesh>
      <mesh
        position={[0, 0.006, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={m.glass}
      >
        <circleGeometry args={[0.045, 24]} />
      </mesh>
      <mesh
        position={[0.09, 0.008, 0]}
        rotation={[0, 0, Math.PI / 2]}
        material={m.walnutMatte}
      >
        <cylinderGeometry args={[0.009, 0.01, 0.09, 10]} />
      </mesh>
    </group>
  );
}

export function SampleBoxes() {
  const colors = ["#c9c1b6", "#7d8a7a", "#a68b6d"];
  return (
    <group>
      {colors.map((c, i) => (
        <mesh
          key={c}
          position={[i * 0.085, 0.035 + (i === 1 ? 0.01 : 0), 0]}
          rotation={[0, i * 0.2, 0]}
          castShadow
        >
          <boxGeometry args={[0.075, 0.07 + (i === 1 ? 0.02 : 0), 0.075]} />
          <meshStandardMaterial color={c} roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

/** Row of books with slightly varied heights for shelves. */
export function Books({
  count = 9,
  seed = 1,
  width = 0.6,
}: {
  count?: number;
  seed?: number;
  width?: number;
}) {
  const inst = useMemo(() => {
    const r = rng(seed);
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ roughness: 0.8 }),
      count,
    );
    let x = -width / 2;
    for (let i = 0; i < count; i++) {
      const t = 0.025 + r() * 0.03;
      const h = 0.2 + r() * 0.1;
      const d = 0.17 + r() * 0.05;
      const lean = i === count - 1 ? -0.25 : 0;
      mesh.setMatrixAt(
        i,
        new THREE.Matrix4().compose(
          new THREE.Vector3(x + t / 2, h / 2, 0),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, lean)),
          new THREE.Vector3(t, h, d),
        ),
      );
      mesh.setColorAt(
        i,
        new THREE.Color(BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)]),
      );
      x += t + 0.002;
    }
    mesh.castShadow = true;
    return mesh;
  }, [count, seed, width]);
  return <primitive object={inst} />;
}

/* ── Personal desk items ─────────────────────────────────────────────── */

const STICKY_COLORS = ["#f2d65c", "#f29bb0", "#8fd3c1", "#f5b36b"];

/** A few sticky notes, flat on the desk or stuck to a notebook. */
export function StickyNotes({ count = 4 }: { count?: number }) {
  const mats = useMemo(
    () =>
      STICKY_COLORS.map(
        (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8 }),
      ),
    [],
  );
  return (
    <group>
      {Array.from({ length: count }, (_, i) => (
        <mesh
          key={i}
          position={[
            (i % 2) * 0.07 - 0.035,
            0.002 + i * 0.0012,
            Math.floor(i / 2) * 0.07 - 0.035,
          ]}
          rotation={[-Math.PI / 2, 0, (i - 1.5) * 0.18]}
          material={mats[i % mats.length]}
        >
          <planeGeometry args={[0.06, 0.06]} />
        </mesh>
      ))}
    </group>
  );
}

/** A loose stack of printed reports with a highlighter on top. */
export function Reports() {
  const m = materials();
  const marker = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#d6e04a", roughness: 0.4 }),
    [],
  );
  return (
    <group>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          position={[i * 0.006, 0.002 + i * 0.003, -i * 0.004]}
          rotation={[0, (i - 1.5) * 0.06, 0]}
          material={m.paper}
          castShadow={i === 3}
        >
          <boxGeometry args={[0.15, 0.002, 0.21]} />
        </mesh>
      ))}
      <mesh
        position={[0.02, 0.019, 0.01]}
        rotation={[0, 0.7, Math.PI / 2]}
        material={marker}
      >
        <cylinderGeometry args={[0.008, 0.008, 0.11, 10]} />
      </mesh>
    </group>
  );
}

/** A phone lying face up with a lit screen. */
export function Phone({ lit }: { lit: boolean }) {
  const m = materials();
  return (
    <group>
      <RoundedBox
        args={[0.075, 0.008, 0.15]}
        radius={0.003}
        smoothness={2}
        position={[0, 0.004, 0]}
        material={m.blackMetal}
      />
      <mesh position={[0, 0.0085, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.066, 0.138]} />
        <meshBasicMaterial
          color={lit ? "#3a5a6e" : "#0d1013"}
          toneMapped={false}
          userData={LIVE}
        />
      </mesh>
    </group>
  );
}

/** Printed product photos fanned out on the desk. */
export function ProductPrints() {
  const tints = ["#c9b8a0", "#8fa7a0", "#b78f86"];
  const m = materials();
  return (
    <group>
      {tints.map((c, i) => (
        <group
          key={c}
          position={[i * 0.03, 0.001 + i * 0.0015, i * 0.012]}
          rotation={[0, 0.35 - i * 0.3, 0]}
        >
          <mesh rotation={[-Math.PI / 2, 0, 0]} material={m.paper}>
            <planeGeometry args={[0.1, 0.13]} />
          </mesh>
          <mesh position={[0, 0.0006, -0.012]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.084, 0.084]} />
            <meshStandardMaterial color={c} roughness={0.6} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Receipt roll next to the calculator. */
export function Receipts() {
  const m = materials();
  return (
    <group>
      <mesh
        position={[0, 0.03, 0]}
        rotation={[0, 0, Math.PI / 2]}
        material={m.paper}
        castShadow
      >
        <cylinderGeometry args={[0.03, 0.03, 0.06, 16]} />
      </mesh>
      <mesh
        position={[0, 0.001, 0.08]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={m.paper}
      >
        <planeGeometry args={[0.055, 0.14]} />
      </mesh>
    </group>
  );
}
