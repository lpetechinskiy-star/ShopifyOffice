"use client";

import { Suspense, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MeshReflectorMaterial, RoundedBox } from "@react-three/drei";
import { ROOM, SCREEN } from "@/components/office3d/layout";
import { materials } from "@/components/office3d/materials";
import { pbr } from "@/components/office3d/pbr";
import { CityView } from "@/components/office3d/window-view";
import { NO_MERGE } from "@/components/office3d/static-merge";
import { FloorLamp, Fixtures } from "@/components/office3d/fixtures";
import { BRAND, CeilingCove, NeonSign, neon } from "@/components/office3d/neon";
import { Books } from "@/components/office3d/furniture";
import { DESK, STATIONS } from "@/components/office3d/layout";
import {
  InstancedModel,
  Model,
  type Placement,
} from "@/components/office3d/models";

const W = ROOM.maxX - ROOM.minX;
const H = ROOM.height;
export { SCREEN };

let screenGlowMaterial: THREE.MeshBasicMaterial | null = null;
/**
 * Bias lighting behind the TV: a brand-green LED contour on the back of the
 * set throws a halo on the wall, brightest at the bezel, gone within a metre.
 */
function screenGlow() {
  if (screenGlowMaterial) return screenGlowMaterial;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 160;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  // a blurred rounded rectangle the size of the screen inside the plane
  g.filter = "blur(22px)";
  g.fillStyle = "#fff";
  const sx = (SCREEN.w / (SCREEN.w + 1.8)) * c.width;
  const sy = (SCREEN.h / (SCREEN.h + 1.3)) * c.height;
  g.beginPath();
  g.roundRect((c.width - sx) / 2, (c.height - sy) / 2, sx, sy, 12);
  g.fill();
  const map = new THREE.CanvasTexture(c);
  screenGlowMaterial = new THREE.MeshBasicMaterial({
    map,
    color: new THREE.Color(BRAND).multiplyScalar(0.22),
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  return screenGlowMaterial;
}

/**
 * Satin lacquer. The texture's own roughness (≈ 0.1, a mirror) turned every
 * ceiling light into a sharp zigzag across the herringbone; the mirror look
 * comes from the blurred reflection instead.
 */
const FLOOR_ROUGHNESS = 0.5;

/** Where the reflection starts to fade out towards the camera (world z). */
const REFLECTION_FADE: [number, number] = [3.0, 5.4];

/**
 * The floor nearest the camera without the mirror: the same parquet laid
 * over the reflective floor, opaque at the front and fading out before the
 * front row of desks. Up close a reflection only reads as ripples and
 * zigzags in the herringbone; further back it stays.
 */
function FloorFadeOverlay({ tex }: { tex: ReturnType<typeof pbr> }) {
  const geometry = useMemo(() => {
    const L = ROOM.frontZ - ROOM.backZ;
    const z0 = REFLECTION_FADE[0];
    const len = ROOM.frontZ - z0;
    const g = new THREE.PlaneGeometry(W, len, 1, 12);
    // UVs continue the main floor's, so the pattern lines up exactly
    const uv = g.attributes.uv;
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 4);
    for (let i = 0; i < uv.count; i++) {
      uv.setY(i, (uv.getY(i) * len) / L);
      // local +y points to the back wall once the plane lies flat
      const z = ROOM.frontZ - (pos.getY(i) + len / 2);
      const k = THREE.MathUtils.smoothstep(
        z,
        REFLECTION_FADE[0],
        REFLECTION_FADE[1],
      );
      colors.set([1, 1, 1, k], i * 4);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 4));
    return g;
  }, []);
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        ...tex,
        roughnessMap: null,
        color: "#705b4d",
        roughness: FLOOR_ROUGHNESS,
        metalness: 0,
        aoMapIntensity: 0.5,
        envMapIntensity: 0.5,
        normalScale: new THREE.Vector2(0.6, 0.6),
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    [tex],
  );
  return (
    <mesh
      geometry={geometry}
      material={material}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0.001, (ROOM.frontZ + REFLECTION_FADE[0]) / 2]}
      receiveShadow
    />
  );
}

export function Floor({ reflections }: { reflections: boolean }) {
  // herringbone oak, one tile ≈ 2 m
  const tex = useMemo(
    () => pbr("parquet", [W / 2, (ROOM.frontZ - ROOM.backZ) / 2]),
    [],
  );
  // the herringbone's relief only catches the ceiling panels as a sparkle of
  // zigzags: keep it soft, and the sheen of the baked environment low
  const normalScale = useMemo(() => new THREE.Vector2(0.6, 0.6), []);
  return (
    <>
      {/* the reflector hides and shows its own mesh around the mirror pass:
          it stays a mesh of its own */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, (ROOM.frontZ + ROOM.backZ) / 2]}
        receiveShadow
        userData={NO_MERGE}
      >
        <planeGeometry args={[W, ROOM.frontZ - ROOM.backZ]} />
        {reflections ? (
          <MeshReflectorMaterial
            {...tex}
            roughnessMap={null}
            color="#705b4d"
            roughness={FLOOR_ROUGHNESS}
            metalness={0}
            aoMapIntensity={0.5}
            envMapIntensity={0.5}
            normalScale={normalScale}
            // a soft, blurred sheen: 512² is plenty (the mirror pass is the
            // costliest part of the floor)
            blur={[360, 110]}
            resolution={512}
            mixBlur={1}
            mixStrength={0.6}
            mixContrast={1.05}
            depthScale={0.9}
            minDepthThreshold={0.35}
            maxDepthThreshold={1.3}
            mirror={0.25}
          />
        ) : (
          <meshStandardMaterial
            {...tex}
            roughnessMap={null}
            color="#705b4d"
            roughness={FLOOR_ROUGHNESS}
            metalness={0}
            aoMapIntensity={0.5}
            envMapIntensity={0.5}
            normalScale={normalScale}
          />
        )}
      </mesh>
      {reflections && <FloorFadeOverlay tex={tex} />}
    </>
  );
}

/** Slab joints on the back wall, one merged mesh (slabs ≈1.4 × 2.1 m). */
let jointGeometry: THREE.BufferGeometry | null = null;
function stoneJoints() {
  if (jointGeometry) return jointGeometry;
  const parts: THREE.BufferGeometry[] = [];
  const cols = 11;
  for (let i = 1; i < cols; i++) {
    const g = new THREE.BoxGeometry(0.006, H, 0.002);
    g.translate(ROOM.minX + (i * W) / cols, H / 2, ROOM.backZ + 0.002);
    parts.push(g);
  }
  const row = new THREE.BoxGeometry(W, 0.006, 0.002);
  row.translate(0, H / 2, ROOM.backZ + 0.002);
  parts.push(row);
  jointGeometry = mergeGeometries(parts)!;
  return jointGeometry;
}

function BackWall() {
  const m = materials();
  return (
    <group>
      <mesh
        position={[0, H / 2, ROOM.backZ]}
        material={m.plaster}
        receiveShadow
      >
        <planeGeometry args={[W, H]} />
      </mesh>
      {/* fine joints between the travertine slabs */}
      <mesh geometry={stoneJoints()} material={m.stoneJoint} />
      {/* green contour light behind the TV, washing the wall round it */}
      <mesh
        position={[SCREEN.x, SCREEN.y, ROOM.backZ + 0.045]}
        material={screenGlow()}
        renderOrder={1}
      >
        <planeGeometry args={[SCREEN.w + 1.8, SCREEN.h + 1.3]} />
      </mesh>
      {/* a slim TV: dark titanium bezel round a body set back from the wall;
          the live board is a DOM layer placed on the screen plane */}
      <mesh
        position={[SCREEN.x, SCREEN.y, ROOM.backZ + 0.06]}
        material={m.blackMetal}
      >
        <boxGeometry args={[SCREEN.w - 0.4, SCREEN.h - 0.3, 0.03]} />
      </mesh>
      <RoundedBox
        args={[SCREEN.w + 0.05, SCREEN.h + 0.05, 0.03]}
        radius={0.012}
        smoothness={3}
        position={[SCREEN.x, SCREEN.y, ROOM.backZ + 0.083]}
        material={m.tvFrame}
        castShadow
      />
      <mesh
        position={[SCREEN.x, SCREEN.y, SCREEN.z + 0.012]}
        material={m.wallScreen}
      >
        <planeGeometry args={[SCREEN.w, SCREEN.h]} />
      </mesh>
      {/* cove light under the screen washing the panel */}
      <mesh
        position={[0, SCREEN.y - SCREEN.h / 2 - 0.12, ROOM.backZ + 0.1]}
        material={m.warmLight}
      >
        <boxGeometry args={[SCREEN.w * 0.9, 0.012, 0.01]} />
      </mesh>
      {/* low credenza */}
      <RoundedBox
        args={[3.8, 0.56, 0.42]}
        radius={0.015}
        smoothness={2}
        position={[0, 0.28, ROOM.backZ + 0.25]}
        material={m.walnut}
        castShadow
        receiveShadow
      />
      <mesh
        position={[0, 0.57, ROOM.backZ + 0.25]}
        material={m.marbleSlab}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[3.84, 0.024, 0.44]} />
      </mesh>
      <Model
        name="vaseBottle"
        position={[-1.45, 0.582, ROOM.backZ + 0.25]}
        scale={0.85}
      />
      <Model
        name="vaseJug"
        position={[-1.12, 0.582, ROOM.backZ + 0.25]}
        rotation={[0, 2.2, 0]}
        scale={0.65}
      />
      <Model
        name="books"
        position={[1.3, 0.582, ROOM.backZ + 0.25]}
        scale={0.7}
      />
      <Shelving x={-4.55} seed={1} />
      <Shelving x={4.55} seed={2} />
    </group>
  );
}

/** Built-in walnut shelving with warm back-lit niches. */
function Shelving({ x, seed }: { x: number; seed: number }) {
  const m = materials();
  const w = 2.5;
  const shelves = [0.78, 1.42, 2.06, 2.7, 3.34];
  const z = ROOM.backZ + 0.2;
  const n = neon();
  return (
    <group position={[x, 0, 0]}>
      {/* cabinet base */}
      <RoundedBox
        args={[w, 0.72, 0.42]}
        radius={0.012}
        smoothness={2}
        position={[0, 0.36, z]}
        material={m.walnut}
        castShadow
        receiveShadow
      />
      {/* back panel (dark) and sides */}
      <mesh position={[0, 2.2, ROOM.backZ + 0.02]} material={m.graphite}>
        <boxGeometry args={[w, 3.0, 0.02]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          position={[s * (w / 2 - 0.02), 2.2, z - 0.02]}
          material={m.walnutMatte}
          castShadow
        >
          <boxGeometry args={[0.04, 3.0, 0.36]} />
        </mesh>
      ))}
      {shelves.map((y, i) => (
        <group key={y}>
          <mesh
            position={[0, y, z - 0.02]}
            material={m.walnutMatte}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[w - 0.04, 0.035, 0.36]} />
          </mesh>
          {/* brand-green LED strip under each shelf, towards the back,
              with the light it throws down the dark back panel */}
          {i < shelves.length - 1 && (
            <>
              <mesh
                position={[0, y + 0.64 - 0.025, ROOM.backZ + 0.06]}
                material={n.tube}
              >
                <boxGeometry args={[w - 0.1, 0.006, 0.006]} />
              </mesh>
              <mesh
                position={[0, y + 0.64 - 0.3, ROOM.backZ + 0.033]}
                material={n.shelfWash}
                renderOrder={2}
              >
                <planeGeometry args={[w - 0.1, 0.55]} />
              </mesh>
            </>
          )}
        </group>
      ))}
      {/* contents */}
      <group position={[-0.65, shelves[0] + 0.018, z - 0.03]}>
        <Books count={10} seed={seed * 3} width={0.5} />
      </group>
      <Model
        name="vaseUrn"
        position={[0.55, shelves[0] + 0.018, z - 0.03]}
        scale={0.9}
      />
      <Model
        name="succulent"
        position={[0.15, shelves[1] + 0.018, z - 0.03]}
        rotation={[0, seed, 0]}
        scale={1.4}
      />
      <Model
        name="vaseJug"
        position={[-0.7, shelves[1] + 0.018, z - 0.03]}
        rotation={[0, seed * 2, 0]}
        scale={0.6}
      />
      <Model
        name="books"
        position={[0.35, shelves[2] + 0.018, z - 0.05]}
        scale={0.76}
      />
      <Model
        name="vaseBottle"
        position={[-0.6, shelves[2] + 0.018, z - 0.03]}
        scale={0.65}
      />
      <Model
        name="succulent"
        position={[-0.25, shelves[3] + 0.018, z - 0.03]}
        rotation={[0, seed * 3, 0]}
        scale={1.2}
      />
      <group position={[0.6, shelves[3] + 0.018, z - 0.03]}>
        <Books count={6} seed={seed * 13} width={0.3} />
      </group>
    </group>
  );
}

/**
 * Floor-to-ceiling glazing on the left wall. The city outside is a real
 * photograph (`CityView`); the glass carries a faint reflection of the room's
 * lights, and the frame is slim and low-contrast so the view reads first.
 */
function WindowWall({ lowDetail }: { lowDetail: boolean }) {
  const m = materials();
  const glass = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#a7c0c7",
        roughness: 0.04,
        metalness: 0,
        envMapIntensity: 3.2,
        transparent: true,
        opacity: 0.13,
        depthWrite: false,
      }),
    [],
  );
  const x = ROOM.minX;
  const len = ROOM.frontZ - ROOM.backZ;
  const zMid = (ROOM.backZ + ROOM.frontZ) / 2;
  const mullions = Math.round(len / 1.45);
  return (
    <group>
      <Suspense fallback={null}>
        <CityView low={lowDetail} />
      </Suspense>
      {Array.from({ length: mullions + 1 }, (_, i) => (
        <mesh
          key={i}
          position={[x, H / 2, ROOM.backZ + (i * len) / mullions]}
          material={m.frame}
          castShadow
        >
          <boxGeometry args={[0.07, H, 0.04]} />
        </mesh>
      ))}
      {/* sill, head and a thin transom */}
      <mesh position={[x, 0.05, zMid]} material={m.frame}>
        <boxGeometry args={[0.12, 0.1, len]} />
      </mesh>
      <mesh position={[x, H - 0.03, zMid]} material={m.frame}>
        <boxGeometry args={[0.1, 0.06, len]} />
      </mesh>
      <mesh position={[x, 3.05, zMid]} material={m.frame}>
        <boxGeometry args={[0.05, 0.025, len]} />
      </mesh>
      <mesh
        position={[x + 0.01, H / 2, zMid]}
        rotation={[0, Math.PI / 2, 0]}
        material={glass}
      >
        <planeGeometry args={[len, H]} />
      </mesh>
    </group>
  );
}

function RightWall() {
  const m = materials();
  const x = ROOM.maxX;
  const len = ROOM.frontZ - ROOM.backZ;
  const slats = useMemo(() => {
    const n = 64;
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.035, H, 0.045),
      m.walnutMatte,
      n,
    );
    for (let i = 0; i < n; i++)
      mesh.setMatrixAt(
        i,
        new THREE.Matrix4().makeTranslation(
          x - 0.04,
          H / 2,
          ROOM.backZ + 0.1 + i * 0.09,
        ),
      );
    mesh.receiveShadow = true;
    return mesh;
  }, [m.walnutMatte, x]);
  return (
    <group>
      <mesh
        position={[x, H / 2, (ROOM.backZ + ROOM.frontZ) / 2]}
        rotation={[0, -Math.PI / 2, 0]}
        material={m.plaster}
        receiveShadow
      >
        <planeGeometry args={[len, H]} />
      </mesh>
      <mesh
        position={[x - 0.02, H / 2, ROOM.backZ + 0.1 + 32 * 0.09]}
        material={m.graphite}
      >
        <boxGeometry args={[0.01, H, 64 * 0.09]} />
      </mesh>
      <primitive object={slats} />
    </group>
  );
}

function Ceiling() {
  const m = materials();
  const zMid = (ROOM.backZ + ROOM.frontZ) / 2;
  const len = ROOM.frontZ - ROOM.backZ;
  return (
    <group>
      <mesh
        position={[0, H, zMid]}
        rotation={[Math.PI / 2, 0, 0]}
        material={m.ceiling}
      >
        <planeGeometry args={[W, len]} />
      </mesh>
      {/* perimeter cove: brand-green line hidden on a dropped soffit */}
      <CeilingCove lip={m.ceiling} />
    </group>
  );
}

/** Lounge corner by the window: sofa, coffee table, two floor lamps. */
function Lounge() {
  const m = materials();
  return (
    <group position={[-6.05, 0, -2.85]} rotation={[0, 0.55, 0]}>
      <mesh
        position={[0, 0.006, 0.35]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={m.rug}
        receiveShadow
      >
        <planeGeometry args={[2.9, 2.1]} />
      </mesh>
      <RoundedBox
        args={[2.1, 0.38, 0.9]}
        radius={0.08}
        smoothness={4}
        position={[0, 0.24, 0]}
        material={m.fabricSofa}
        castShadow
        receiveShadow
      />
      <RoundedBox
        args={[2.1, 0.42, 0.22]}
        radius={0.09}
        smoothness={4}
        position={[0, 0.58, -0.36]}
        material={m.fabricSofa}
        castShadow
      />
      {[-1, 1].map((s) => (
        <RoundedBox
          key={s}
          args={[0.22, 0.5, 0.9]}
          radius={0.08}
          smoothness={4}
          position={[s * 1.0, 0.36, 0]}
          material={m.fabricSofa}
          castShadow
        />
      ))}
      {[-0.45, 0.45].map((x) => (
        <RoundedBox
          key={x}
          args={[0.85, 0.14, 0.62]}
          radius={0.06}
          smoothness={4}
          position={[x, 0.48, 0.08]}
          material={m.fabricSofa}
          castShadow
        />
      ))}
      <mesh
        position={[0.2, 0.36, 1.05]}
        material={m.marbleRound}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[0.38, 0.38, 0.04, 40]} />
      </mesh>
      <mesh position={[0.2, 0.17, 1.05]} material={m.blackMetal}>
        <cylinderGeometry args={[0.05, 0.12, 0.34, 20]} />
      </mesh>
      <Model name="vaseUrn" position={[0.05, 0.38, 1.0]} scale={0.6} />
      {/* mid-century lounge chair turned towards the sofa */}
      <Model
        name="loungeChair"
        position={[-0.75, 0, 1.85]}
        rotation={[0, 2.27, 0]}
      />
      <Model
        name="sideTable"
        position={[-1.5, 0, 0.05]}
        rotation={[0, 0.1, 0]}
        scale={0.9}
      />
      <Model name="vaseBottle" position={[-1.5, 0.5, 0.05]} scale={0.55} />
      {/* tripod floor lamp at the shelf end of the sofa: the window end stays
          clear so nothing stands in front of the Burj Khalifa */}
      <group position={[1.55, 0, -0.6]}>
        <FloorLamp />
      </group>
      {/* arc lamp beside the coffee table, reaching over the sofa */}
      <group position={[1.35, 0, 0.75]} rotation={[0, -0.75, 0]}>
        <mesh position={[0, 0.02, 0]} material={m.blackMetal}>
          <cylinderGeometry args={[0.16, 0.16, 0.04, 24]} />
        </mesh>
        <mesh position={[0, 0.95, 0]} material={m.bronze}>
          <cylinderGeometry args={[0.012, 0.012, 1.9, 8]} />
        </mesh>
        <mesh
          position={[-0.35, 1.9, 0.15]}
          rotation={[0, 0.4, 1.2]}
          material={m.bronze}
        >
          <cylinderGeometry args={[0.01, 0.01, 0.85, 8]} />
        </mesh>
        <mesh
          position={[-0.72, 1.62, 0.3]}
          material={m.ceramicLight}
          castShadow
        >
          <sphereGeometry
            args={[0.17, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]}
          />
        </mesh>
        <mesh
          position={[-0.72, 1.6, 0.3]}
          rotation={[Math.PI / 2, 0, 0]}
          material={m.warmLight}
        >
          <circleGeometry args={[0.15, 24]} />
        </mesh>
        <pointLight
          position={[-0.72, 1.45, 0.3]}
          color="#ffb877"
          intensity={2.2}
          distance={4.5}
          decay={2}
        />
      </group>
    </group>
  );
}

/**
 * Area rug under the middle column of desks: a wool field inside a darker
 * border, one mesh (vertex colours tint the carpet texture). It runs towards
 * the camera so the front of the frame is not bare parquet.
 */
const RUG = { x: 0, z: 0.55, w: 4.2, d: 6.7, border: 0.26 } as const;

function AreaRug() {
  const geometry = useMemo(() => {
    const { w, d, border: b } = RUG;
    const field = new THREE.Color("#b09a80");
    const edge = new THREE.Color("#3e3129");
    const quads: THREE.BufferGeometry[] = [];
    // x0, z0, x1, z1 in rug space; the field and four border strips
    const parts: [number, number, number, number, THREE.Color][] = [
      [-w / 2 + b, -d / 2 + b, w / 2 - b, d / 2 - b, field],
      [-w / 2, -d / 2, w / 2, -d / 2 + b, edge],
      [-w / 2, d / 2 - b, w / 2, d / 2, edge],
      [-w / 2, -d / 2 + b, -w / 2 + b, d / 2 - b, edge],
      [w / 2 - b, -d / 2 + b, w / 2, d / 2 - b, edge],
    ];
    for (const [x0, z0, x1, z1, c] of parts) {
      const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
      g.rotateX(-Math.PI / 2);
      g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
      // texture coordinates in metres so the weave has one scale everywhere
      const pos = g.attributes.position;
      const uv = g.attributes.uv;
      const col = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, pos.getX(i) / 1.4, pos.getZ(i) / 1.4);
        c.toArray(col, i * 3);
      }
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      quads.push(g);
    }
    return mergeGeometries(quads)!;
  }, []);
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        ...pbr("wool", [1, 1]),
        vertexColors: true,
        roughness: 1,
        aoMapIntensity: 0.6,
        envMapIntensity: 0.3,
        // above the floor (and its near-camera overlay) without z-fighting
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    [],
  );
  return (
    <mesh
      geometry={geometry}
      material={material}
      position={[RUG.x, 0.004, RUG.z]}
      receiveShadow
    />
  );
}

const TALL_PLANTS: Placement[] = [
  // foreground, at the left edge of the home view
  { position: [-4.9, 0, 3.6], rotationY: 1.1, scale: 1.5 },
  { position: [-7.0, 0, 0.6], rotationY: 0.4, scale: 1.45 },
  { position: [6.85, 0, -3.65], rotationY: 2.1, scale: 1.55 },
  { position: [7.0, 0, 3.4], rotationY: 4.0, scale: 1.35 },
];
const LEAFY_PLANTS: Placement[] = [
  // foreground, at the right edge of the home view
  { position: [4.35, 0, 2.95], rotationY: 0.9, scale: 1.4 },
  { position: [-2.55, 0, -3.95], rotationY: 0.3, scale: 1.25 },
  { position: [2.55, 0, -3.95], rotationY: 2.6, scale: 1.2 },
];
/** One succulent on each desk, left of the laptop (station space → world). */
const DESK_SUCCULENTS: Placement[] = STATIONS.map((st, i) => {
  const local = new THREE.Vector3(-0.3, DESK.height, 0.2).applyAxisAngle(
    new THREE.Vector3(0, 1, 0),
    st.rotY,
  );
  return {
    position: [st.x + local.x, local.y, st.z + local.z],
    rotationY: i * 1.7,
    scale: 0.85,
  };
});

/** Neon sign on the free stretch of back wall above the sofa. */
const SIGN_POSITION: [number, number, number] = [-6.7, 2.78, ROOM.backZ + 0.07];

export function Room({
  reflections,
  reduced = false,
  lowDetail = false,
}: {
  reflections: boolean;
  reduced?: boolean;
  /** Low quality tier: the lighter city photo. */
  lowDetail?: boolean;
}) {
  return (
    <group>
      <Floor reflections={reflections} />
      <AreaRug />
      <BackWall />
      <WindowWall lowDetail={lowDetail} />
      <RightWall />
      <Ceiling />
      <Lounge />
      <Fixtures />
      <group position={SIGN_POSITION}>
        <NeonSign reduced={reduced} />
      </group>
      <InstancedModel name="plantTall" placements={TALL_PLANTS} />
      <InstancedModel name="plantLeafy" placements={LEAFY_PLANTS} />
      <InstancedModel name="succulent" placements={DESK_SUCCULENTS} />
    </group>
  );
}
