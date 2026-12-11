"use client";

import {
  Component,
  Suspense,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import * as THREE from "three";
import { sharpen } from "@/components/office3d/pbr";
import { useGLTF } from "@react-three/drei";
import { ContactBlob } from "@/components/office3d/contact";

/**
 * Scanned CC0 models from Poly Haven (see public/office/CREDITS.md), stored
 * as GLB with Meshopt geometry and webp textures. The Meshopt decoder ships
 * with three, so nothing is fetched from a CDN at run time.
 */
export const MODELS = {
  loungeChair: "/office/models/lounge-chair.glb",
  plantTall: "/office/models/plant-tall.glb",
  plantLeafy: "/office/models/plant-leafy.glb",
  succulent: "/office/models/succulent.glb",
  vaseBottle: "/office/models/vase-bottle.glb",
  vaseUrn: "/office/models/vase-urn.glb",
  vaseJug: "/office/models/vase-jug.glb",
  books: "/office/models/books.glb",
  sideTable: "/office/models/side-table.glb",
  wallSconce: "/office/models/wall-sconce.glb",
} as const;

export type ModelName = keyof typeof MODELS;

/**
 * A model that fails to load (offline, blocked request) is left out instead of
 * taking the whole office down with it.
 */
export class AssetBoundary extends Component<
  { children: ReactNode; onError?: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("[office] 3D asset failed to load", error);
    this.props.onError?.();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Pots and vases: glazed ceramic (the scans come in as plain standard). */
const CERAMIC = /_pot$|^ceramic_vase|^potted_plant_04$/;
const prepared = new WeakSet<THREE.Object3D>();
const glazed = new Map<THREE.Material, THREE.Material>();

function glaze(std: THREE.MeshStandardMaterial) {
  let out = glazed.get(std);
  if (!out) {
    const m = new THREE.MeshPhysicalMaterial();
    THREE.MeshStandardMaterial.prototype.copy.call(m, std);
    m.defines = { STANDARD: "", PHYSICAL: "" };
    m.clearcoat = 0.35;
    m.clearcoatRoughness = 0.25;
    glazed.set(std, (out = m));
  }
  return out;
}

/**
 * Once per loaded file: glazed ceramics, and cut-out leaves that blend their
 * edges through MSAA coverage instead of stepping at the alpha cut-off.
 */
function prepare(scene: THREE.Object3D) {
  if (prepared.has(scene)) return;
  prepared.add(scene);
  scene.traverse((c) => {
    const mesh = c as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    sharpen(mat);
    if (mat.alphaTest > 0) mat.alphaToCoverage = true;
    if (mat.isMeshStandardMaterial && CERAMIC.test(mat.name))
      mesh.material = glaze(mat);
  });
}

/** The model's footprint: centre and size on the floor, and its base. */
const footprints = new WeakMap<
  THREE.Object3D,
  { x: number; z: number; w: number; d: number; y: number }
>();
function footprint(scene: THREE.Object3D) {
  let f = footprints.get(scene);
  if (!f) {
    const box = new THREE.Box3().setFromObject(scene);
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    f = { x: c.x, z: c.z, w: size.x * 1.25, d: size.z * 1.25, y: box.min.y };
    footprints.set(scene, f);
  }
  return f;
}

/** Load without Draco (none of the files use it) and with Meshopt. */
function useModel(name: ModelName) {
  const gltf = useGLTF(MODELS[name], false, true);
  prepare(gltf.scene);
  return gltf;
}

/** Soft contact shadows under pots and vases; not under furniture. */
const GROUNDED = new Set<ModelName>([
  "plantTall",
  "plantLeafy",
  "succulent",
  "vaseBottle",
  "vaseUrn",
  "vaseJug",
]);

function Grounding({
  scene,
  position = [0, 0, 0],
  rotationY = 0,
  scale = 1,
}: {
  scene: THREE.Object3D;
  position?: [number, number, number];
  rotationY?: number;
  scale?: number;
}) {
  const f = footprint(scene);
  const cos = Math.cos(rotationY);
  const sin = Math.sin(rotationY);
  const size = Math.max(f.w, f.d) * scale;
  return (
    <ContactBlob
      width={size}
      position={[
        position[0] + (f.x * cos + f.z * sin) * scale,
        position[1] + f.y * scale,
        position[2] + (-f.x * sin + f.z * cos) * scale,
      ]}
    />
  );
}

interface ModelProps {
  name: ModelName;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  shadows?: boolean;
}

function ModelInner({
  name,
  position,
  rotation,
  scale = 1,
  shadows = true,
}: ModelProps) {
  const { scene } = useModel(name);
  // a shallow clone shares geometry and materials with every other copy
  const object = useMemo(() => {
    const o = scene.clone(true);
    o.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.castShadow = shadows;
        c.receiveShadow = true;
      }
    });
    return o;
  }, [scene, shadows]);
  return (
    <>
      <primitive
        object={object}
        position={position}
        rotation={rotation}
        scale={scale}
      />
      {GROUNDED.has(name) && (
        <Grounding
          scene={scene}
          position={position}
          rotationY={rotation?.[1]}
          scale={scale}
        />
      )}
    </>
  );
}

/** One placed model; it appears once loaded without holding up the room. */
export function Model(props: ModelProps) {
  return (
    <AssetBoundary>
      <Suspense fallback={null}>
        <ModelInner {...props} />
      </Suspense>
    </AssetBoundary>
  );
}

export interface Placement {
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
}

function InstancedInner({
  name,
  placements,
  shadows,
}: {
  name: ModelName;
  placements: Placement[];
  shadows: boolean;
}) {
  const { scene } = useModel(name);
  // every mesh in the file becomes one InstancedMesh: one draw call per
  // part for all copies
  const parts = useMemo(() => {
    scene.updateMatrixWorld(true);
    const list: {
      geometry: THREE.BufferGeometry;
      material: THREE.Material;
      local: THREE.Matrix4;
    }[] = [];
    scene.traverse((c) => {
      const mesh = c as THREE.Mesh;
      if (mesh.isMesh)
        list.push({
          geometry: mesh.geometry,
          material: mesh.material as THREE.Material,
          local: mesh.matrixWorld.clone(),
        });
    });
    return list;
  }, [scene]);
  return (
    <>
      {parts.map((p, i) => (
        <InstancedPart
          key={i}
          part={p}
          placements={placements}
          shadows={shadows}
        />
      ))}
      {GROUNDED.has(name) &&
        placements.map((p, i) => (
          <Grounding
            key={`g${i}`}
            scene={scene}
            position={p.position}
            rotationY={p.rotationY}
            scale={p.scale}
          />
        ))}
    </>
  );
}

function InstancedPart({
  part,
  placements,
  shadows,
}: {
  part: {
    geometry: THREE.BufferGeometry;
    material: THREE.Material;
    local: THREE.Matrix4;
  };
  placements: Placement[];
  shadows: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    placements.forEach((p, i) => {
      const s = p.scale ?? 1;
      m.compose(
        new THREE.Vector3(...p.position),
        q.setFromAxisAngle(up, p.rotationY ?? 0),
        new THREE.Vector3(s, s, s),
      ).multiply(part.local);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [placements, part]);
  return (
    <instancedMesh
      ref={ref}
      args={[part.geometry, part.material, placements.length]}
      castShadow={shadows}
      receiveShadow
    />
  );
}

/** Many copies of one model in world space, drawn with instancing. */
export function InstancedModel({
  name,
  placements,
  shadows = true,
}: {
  name: ModelName;
  placements: Placement[];
  shadows?: boolean;
}) {
  return (
    <AssetBoundary>
      <Suspense fallback={null}>
        <InstancedInner name={name} placements={placements} shadows={shadows} />
      </Suspense>
    </AssetBoundary>
  );
}
