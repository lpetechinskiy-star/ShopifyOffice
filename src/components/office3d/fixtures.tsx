"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { DESK, ROOM, STATIONS } from "@/components/office3d/layout";
import { materials } from "@/components/office3d/materials";
import { InstancedModel, type Placement } from "@/components/office3d/models";

/**
 * Light fittings. Only the sun casts shadows; every fitting here is lit
 * geometry (emissive, so bloom picks it up) plus a baked-looking pool of light
 * drawn as an additive decal. Each kind of part is one InstancedMesh, so the
 * whole set costs a dozen draw calls and no extra per-pixel lights.
 */

const H = ROOM.height;
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Layer for things the floor should not mirror. The floor reflection renders
 * with its own camera on layer 0 only; the room camera also sees this one.
 * The bright globes otherwise show up as blurred blobs near the camera.
 */
export const NOT_REFLECTED = 1;

/* ------------------------------------------------------------------ */
/* Shared decal textures and materials                                 */
/* ------------------------------------------------------------------ */

let cache: ReturnType<typeof createShared> | null = null;

function canvasTexture(
  w: number,
  h: number,
  paint: (g: CanvasRenderingContext2D) => void,
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  paint(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function additive(map: THREE.Texture, color: THREE.Color) {
  return new THREE.MeshBasicMaterial({
    map,
    color,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
}

function createShared() {
  // a soft round pool: bright core, long falloff
  const pool = canvasTexture(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.3, "rgba(255,255,255,0.6)");
    r.addColorStop(0.7, "rgba(255,255,255,0.15)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });
  // the scallop a downlight draws on the wall below it: a bright cusp at the
  // top that opens into a soft parabola and fades out towards the floor
  const scallop = canvasTexture(128, 256, (g) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, 128, 256);
    g.filter = "blur(10px)";
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.35, "rgba(255,255,255,0.55)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(64, 6);
    g.quadraticCurveTo(122, 70, 112, 250);
    g.lineTo(16, 250);
    g.quadraticCurveTo(6, 70, 64, 6);
    g.fill();
  });
  // a sconce washes the wall both up and down from the shade
  const wash = canvasTexture(128, 256, (g) => {
    const r = g.createRadialGradient(64, 150, 0, 64, 150, 120);
    r.addColorStop(0, "rgba(255,255,255,1)");
    r.addColorStop(0.4, "rgba(255,255,255,0.35)");
    r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 256);
  });

  const warm = new THREE.Color("#ffbf80");
  return {
    deskPool: additive(pool, warm.clone().multiplyScalar(0.3)),
    floorPool: additive(pool, warm.clone().multiplyScalar(0.13)),
    scallop: additive(scallop, warm.clone().multiplyScalar(0.3)),
    wash: additive(wash, warm.clone().multiplyScalar(0.45)),
    /** Lit opal glass: warm 2700 K, bright enough for the bloom pass. */
    opal: new THREE.MeshStandardMaterial({
      color: "#f6eee2",
      emissive: new THREE.Color("#ffc890"),
      emissiveIntensity: 1.5,
      roughness: 0.35,
    }),
    /** Downlight lens: a small, very bright disc. */
    lens: new THREE.MeshBasicMaterial({
      color: new THREE.Color("#ffe0b8").multiplyScalar(2.6),
      toneMapped: false,
    }),
    /** Linen drum shade glowing from the bulb inside. */
    linen: new THREE.MeshStandardMaterial({
      color: "#e9ddc9",
      emissive: new THREE.Color("#ffbe7d"),
      emissiveIntensity: 0.95,
      roughness: 0.9,
      side: THREE.DoubleSide,
    }),
    plane: new THREE.PlaneGeometry(1, 1),
  };
}

function shared() {
  if (!cache) cache = createShared();
  return cache;
}

/* ------------------------------------------------------------------ */
/* Instancing helper                                                   */
/* ------------------------------------------------------------------ */

interface Item {
  position: [number, number, number];
  /** Euler rotation (radians) */
  rotation?: [number, number, number];
  scale?: [number, number, number];
}

function useInstanced(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  items: Item[],
  { shadows = false, order = 0 }: { shadows?: boolean; order?: number } = {},
) {
  return useMemo(() => {
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    items.forEach((it, i) => {
      q.setFromEuler(e.set(...(it.rotation ?? [0, 0, 0])));
      m.compose(
        new THREE.Vector3(...it.position),
        q,
        new THREE.Vector3(...(it.scale ?? [1, 1, 1])),
      );
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.castShadow = shadows;
    mesh.receiveShadow = !material.transparent;
    mesh.renderOrder = order;
    return mesh;
  }, [geometry, material, items, shadows, order]);
}

function Instanced(props: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  items: Item[];
  shadows?: boolean;
  order?: number;
  layer?: number;
}) {
  const mesh = useInstanced(props.geometry, props.material, props.items, {
    shadows: props.shadows,
    order: props.order,
  });
  if (props.layer !== undefined) mesh.layers.set(props.layer);
  return <primitive object={mesh} />;
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

/** Station-local point → world. */
function onDesk(i: number, x: number, z: number): [number, number] {
  const st = STATIONS[i];
  const v = new THREE.Vector3(x, 0, z).applyAxisAngle(UP, st.rotY);
  return [st.x + v.x, st.z + v.z];
}

/**
 * Opal globe pendants hang over three of the outer desks. The middle column
 * (Theo, Felix) sits in the camera's line to the wall TV, where a pendant
 * would slide behind the live board, and a globe over Luna's desk would
 * hang in front of the glazing and the Burj Khalifa: those three desks are
 * lit by recessed spots instead.
 */
const SPOT_DESKS = STATIONS.map((s, i) => i).filter(
  (i) => STATIONS[i].x === 0 || STATIONS[i].id === "ad-strategist",
);
const PENDANT_DESKS = STATIONS.map((s, i) => i).filter(
  (i) => !SPOT_DESKS.includes(i),
);
const GLOBE_R = 0.16;
const GLOBE_Y = 2.6;
const PENDANTS = PENDANT_DESKS.map((i) => onDesk(i, 0, 0.05));

/** Recessed downlights: over the middle desks, the walls and the aisles. */
const DOWNLIGHTS: [number, number][] = [
  // a pair over each spot-lit desk
  ...SPOT_DESKS.flatMap((i) => [onDesk(i, -0.45, 0.05), onDesk(i, 0.45, 0.05)]),
  // wall washers over the shelving
  [-5.2, -4.1],
  [-3.9, -4.1],
  [3.9, -4.1],
  [5.2, -4.1],
  // aisles and lounge
  [-1.9, 0.2],
  [1.9, 0.2],
  [-5.7, -1.3],
  [5.6, 0.3],
  [-1.9, 4.3],
  [1.9, 4.3],
  [5.6, 4.1],
  [-5.4, 3.9],
];

/** Wall sconces flanking the shelving, plate on the back wall. */
const SCONCES: [number, number][] = [
  // (the stretch left of the left shelving carries the neon sign instead)
  [-3.14, 2.25],
  [3.14, 2.25],
  [6.12, 2.25],
];

/* ------------------------------------------------------------------ */
/* Fittings                                                            */
/* ------------------------------------------------------------------ */

function Pendants() {
  const m = materials();
  const s = shared();
  const geo = useMemo(
    () => ({
      globe: new THREE.SphereGeometry(GLOBE_R, 28, 18),
      cap: new THREE.CylinderGeometry(0.035, 0.05, 0.07, 20),
      cord: new THREE.CylinderGeometry(0.003, 0.003, 1, 5),
      canopy: new THREE.CylinderGeometry(0.06, 0.06, 0.025, 20),
    }),
    [],
  );
  const cordTop = H;
  const cordBottom = GLOBE_Y + GLOBE_R + 0.06;
  const items = useMemo(() => {
    const at = (y: number, sy = 1) =>
      PENDANTS.map(([x, z]) => ({
        position: [x, y, z] as [number, number, number],
        scale: [1, sy, 1] as [number, number, number],
      }));
    return {
      globe: at(GLOBE_Y),
      cap: at(GLOBE_Y + GLOBE_R + 0.02),
      cord: at((cordTop + cordBottom) / 2, cordTop - cordBottom),
      canopy: at(H - 0.012),
      pool: PENDANT_DESKS.map((i) => {
        const [x, z] = onDesk(i, 0, 0.02);
        return {
          position: [x, DESK.height + 0.004, z] as [number, number, number],
          rotation: [-Math.PI / 2, 0, STATIONS[i].rotY] as [
            number,
            number,
            number,
          ],
          scale: [1.7, 1.15, 1] as [number, number, number],
        };
      }),
    };
  }, [cordBottom, cordTop]);
  return (
    <group>
      <Instanced
        geometry={geo.globe}
        material={s.opal}
        items={items.globe}
        layer={NOT_REFLECTED}
      />
      <Instanced
        geometry={geo.cap}
        material={m.bronze}
        items={items.cap}
        shadows
      />
      <Instanced
        geometry={geo.cord}
        material={m.blackMetal}
        items={items.cord}
      />
      <Instanced
        geometry={geo.canopy}
        material={m.bronze}
        items={items.canopy}
      />
      <Instanced
        geometry={s.plane}
        material={s.deskPool}
        items={items.pool}
        order={2}
      />
    </group>
  );
}

function Downlights() {
  const m = materials();
  const s = shared();
  const geo = useMemo(
    () => ({
      trim: new THREE.CylinderGeometry(0.075, 0.075, 0.012, 20),
      lens: new THREE.CircleGeometry(0.052, 20),
    }),
    [],
  );
  const items = useMemo(() => {
    const deskPools = SPOT_DESKS.map((i) => {
      const [x, z] = onDesk(i, 0, 0.02);
      return {
        position: [x, DESK.height + 0.004, z] as [number, number, number],
        rotation: [-Math.PI / 2, 0, STATIONS[i].rotY] as [
          number,
          number,
          number,
        ],
        scale: [1.9, 1.1, 1] as [number, number, number],
      };
    });
    // pools nearer the camera read as lens blobs on the floor: left out
    const floor = DOWNLIGHTS.filter(([, z]) => z > -4 && z < 3).map(
      ([x, z]) => ({
        position: [x, 0.006, z] as [number, number, number],
        rotation: [-Math.PI / 2, 0, 0] as [number, number, number],
        scale: [3, 3, 1] as [number, number, number],
      }),
    );
    const scallops = DOWNLIGHTS.filter(([, z]) => z <= -4).map(([x]) => ({
      position: [x, H - 1.45, ROOM.backZ + 0.036] as [number, number, number],
      scale: [1.15, 2.7, 1] as [number, number, number],
    }));
    return {
      trim: DOWNLIGHTS.map(([x, z]) => ({
        position: [x, H - 0.005, z] as [number, number, number],
      })),
      lens: DOWNLIGHTS.map(([x, z]) => ({
        position: [x, H - 0.013, z] as [number, number, number],
        rotation: [Math.PI / 2, 0, 0] as [number, number, number],
      })),
      deskPools,
      floor,
      scallops,
    };
  }, []);
  return (
    <group>
      <Instanced
        geometry={geo.trim}
        material={m.aluminium}
        items={items.trim}
      />
      <Instanced geometry={geo.lens} material={s.lens} items={items.lens} />
      <Instanced
        geometry={s.plane}
        material={s.deskPool}
        items={items.deskPools}
        order={2}
      />
      <Instanced
        geometry={s.plane}
        material={s.floorPool}
        items={items.floor}
        order={2}
      />
      <Instanced
        geometry={s.plane}
        material={s.scallop}
        items={items.scallops}
        order={2}
      />
    </group>
  );
}

const SCONCE_PLACEMENTS: Placement[] = SCONCES.map(([x, y]) => ({
  position: [x, y, ROOM.backZ],
}));

function Sconces() {
  const s = shared();
  const wash = useMemo(
    () =>
      SCONCES.map(([x, y]) => ({
        position: [x, y + 0.1, ROOM.backZ + 0.03] as [number, number, number],
        scale: [0.95, 1.9, 1] as [number, number, number],
      })),
    [],
  );
  return (
    <group>
      <InstancedModel name="wallSconce" placements={SCONCE_PLACEMENTS} />
      <Instanced geometry={s.plane} material={s.wash} items={wash} order={2} />
    </group>
  );
}

/** Tripod floor lamp with a glowing linen drum (lounge, by the sofa). */
export function FloorLamp() {
  const m = materials();
  const s = shared();
  const geo = useMemo(
    () => ({
      leg: new THREE.CylinderGeometry(0.009, 0.007, 1.42, 6),
      shade: new THREE.CylinderGeometry(0.2, 0.22, 0.3, 32, 1, true),
      top: new THREE.CircleGeometry(0.2, 32),
    }),
    [],
  );
  return (
    <group>
      {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((a) => (
        <mesh
          key={a}
          geometry={geo.leg}
          material={m.walnutMatte}
          position={[Math.sin(a) * 0.14, 0.69, Math.cos(a) * 0.14]}
          rotation={[Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2]}
          castShadow
        />
      ))}
      <mesh
        geometry={geo.shade}
        material={s.linen}
        position={[0, 1.5, 0]}
        castShadow
      />
      <mesh
        geometry={geo.top}
        material={s.linen}
        position={[0, 1.65, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      />
      {/* the pool the shade throws on the floor */}
      <mesh
        geometry={s.plane}
        material={s.floorPool}
        position={[0, 0.008, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[2.6, 2.6, 1]}
        renderOrder={2}
      />
    </group>
  );
}

export function Fixtures() {
  return (
    <group>
      <Pendants />
      <Downlights />
      <Sconces />
    </group>
  );
}
