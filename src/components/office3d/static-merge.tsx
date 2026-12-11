"use client";

import { useEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Layer of everything that casts into the sun's baked shadow map: the merged
 * room and furniture, and the chairs (see Lighting).
 */
export const STATIC_SHADOW_LAYER = 3;
/** Layer of the people: the only casters of the live shadow map. */
export const PEOPLE_SHADOW_LAYER = 4;

/**
 * Layer for things the floor should not mirror. The floor reflection renders
 * with its own camera on layer 0 only; the room camera also sees this one.
 */
export const NOT_REFLECTED = 1;
/**
 * Static meshes higher than this (desk tops, shelves, the ceiling) are left
 * out of the floor's blurred reflection: the mirror pass would draw them a
 * second time for a smudge nobody can make out.
 */
const REFLECT_BELOW = 0.6;

/** Marks a subtree that changes after mounting: never merged. */
export const NO_MERGE = { noMerge: true } as const;
/**
 * Marks a subtree that moves as one piece (a swivelling chair, the mug that
 * travels to a hand, the clock's hands): its meshes are merged with every
 * other rigid piece of the same material into one skinned mesh, where each
 * piece is a bone that follows the marked group.
 */
export const RIGID = { rigid: true } as const;
/**
 * Marks a material whose colour changes at run time (screens, neon): its
 * meshes are merged with it as it is, never re-coloured into a shared one.
 */
export const LIVE = { live: true } as const;

const SKIP_KEYS = new Set([
  "uuid",
  "name",
  "id",
  "version",
  "userData",
  "color",
  // added once a material has been drawn: says nothing about its look
  "_listeners",
]);
/** Carried per vertex by the shared standard material (see sharedStandard). */
const PER_VERTEX_PBR = new Set(["roughness", "metalness"]);

function describe(v: unknown): string {
  if (v === null || v === undefined) return String(v);
  if (typeof v === "function") return "fn";
  if (typeof v !== "object") return String(v);
  if (v instanceof THREE.Color) return v.getHexString();
  if (v instanceof THREE.Texture) return v.uuid;
  if (v instanceof THREE.Vector2) return `${v.x},${v.y}`;
  if (v instanceof THREE.Euler) return `${v.x},${v.y},${v.z}`;
  return "?";
}

const isStandard = (m: THREE.Material): m is THREE.MeshStandardMaterial =>
  !!(m as THREE.MeshStandardMaterial).isMeshStandardMaterial;

/**
 * What a material looks like apart from its base colour (and, for standard
 * materials, its roughness and metalness), or null when it must keep its
 * identity (live, custom shader, vertex colours of its own). Materials of
 * one class are drawn as one material with those values in the vertices.
 */
function colourClass(m: THREE.Material): string | null {
  const std = m as THREE.MeshStandardMaterial;
  if (m.userData.live || std.vertexColors || !std.color) return null;
  if (m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile)
    return null;
  if (
    !(
      isStandard(m) ||
      (m as THREE.MeshBasicMaterial).isMeshBasicMaterial ||
      (m as THREE.MeshLambertMaterial).isMeshLambertMaterial
    )
  )
    return null;
  const parts = [m.type];
  // own keys, private ones included: the physical extras (clearcoat,
  // sheen, transmission...) live behind accessors in "_" fields
  for (const k of Object.keys(m).sort()) {
    if (SKIP_KEYS.has(k) || (isStandard(m) && PER_VERTEX_PBR.has(k))) continue;
    parts.push(
      `${k}=${describe((m as unknown as Record<string, unknown>)[k])}`,
    );
  }
  return parts.join(";");
}

/**
 * The material a colour class is drawn with: a copy of one of them, white,
 * reading colour from the vertices, and for standard materials roughness
 * and metalness too (attribute `pbr`).
 */
function sharedMaterial(proto: THREE.Material) {
  const shared = proto.clone() as THREE.MeshStandardMaterial;
  shared.color.setRGB(1, 1, 1);
  shared.vertexColors = true;
  shared.name = "merged-colours";
  if (isStandard(shared)) {
    shared.roughness = 1;
    shared.metalness = 1;
    shared.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute vec2 pbr;\nvarying vec2 vPbr;",
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvPbr = pbr;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vPbr;")
        .replace(
          "#include <roughnessmap_fragment>",
          THREE.ShaderChunk.roughnessmap_fragment.replace(
            "= roughness;",
            "= vPbr.x;",
          ),
        )
        .replace(
          "#include <metalnessmap_fragment>",
          THREE.ShaderChunk.metalnessmap_fragment.replace(
            "= metalness;",
            "= vPbr.y;",
          ),
        );
    };
    shared.customProgramCacheKey = () => "merged-pbr";
  }
  return shared;
}

const PLAIN_BEFORE_RENDER = THREE.Object3D.prototype.onBeforeRender;

function mergeable(mesh: THREE.Mesh) {
  const m = mesh.material;
  return (
    !Array.isArray(m) &&
    !(mesh as THREE.SkinnedMesh).isSkinnedMesh &&
    !(mesh as THREE.InstancedMesh).isInstancedMesh &&
    // blended surfaces are drawn back to front, except additive ones (light
    // pools, glows) and multiplied ones (contact shadows), which come out
    // the same in any order
    (!m.transparent ||
      m.blending === THREE.AdditiveBlending ||
      m.blending === THREE.MultiplyBlending) &&
    !mesh.geometry.morphAttributes.position &&
    mesh.onBeforeRender === PLAIN_BEFORE_RENDER
  );
}

interface Found {
  mesh: THREE.Mesh;
  /** Index of the rigid piece it moves with, or -1 when static. */
  piece: number;
}

/**
 * Meshes in `root` that can be merged, skipping marked subtrees; each with
 * the rigid piece (nearest marked group) it belongs to.
 */
function collect(
  root: THREE.Object3D,
  out: Found[],
  pieces: THREE.Object3D[],
  piece = -1,
) {
  for (const child of root.children) {
    if (child.userData.noMerge || child.userData.mergeBone) continue;
    let p = piece;
    if (child.userData.rigid) {
      p = pieces.length;
      pieces.push(child);
    }
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mergeable(mesh)) out.push({ mesh, piece: p });
    collect(child, out, pieces, p);
  }
}

/**
 * Puts every shadow caster on its shadow map's layer: people (skinned) on
 * the live one, everything else on the baked one. True when a new static
 * caster turned up (the baked map is then out of date).
 */
function assignShadowLayers(root: THREE.Object3D) {
  let changed = false;
  root.traverse((o) => {
    if (!o.castShadow) return;
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
      o.layers.enable(PEOPLE_SHADOW_LAYER);
    } else if (!o.layers.isEnabled(STATIC_SHADOW_LAYER)) {
      o.layers.enable(STATIC_SHADOW_LAYER);
      changed = true;
    }
  });
  return changed;
}

/** Layer mask for a static mesh whose world bounds are `box`. */
function reflectionMask(mask: number, box: THREE.Box3) {
  // tall things above the floor's blurred mirror, and flat things lying on
  // the floor (rugs, light pools: their mirror image is the same plane)
  const mirrored = box.min.y < REFLECT_BELOW && box.max.y > 0.02;
  return mirrored ? mask : (mask & ~1) | (1 << NOT_REFLECTED);
}

/**
 * The same rule for what is not merged (instanced, blended, marked meshes):
 * each is placed once, the first time it is seen. People stay in the mirror.
 */
function assignReflectionLayers(root: THREE.Object3D) {
  const box = new THREE.Box3();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!(mesh.isMesh || (o as THREE.Points).isPoints)) return;
    if (o.userData.reflection || (mesh as THREE.SkinnedMesh).isSkinnedMesh)
      return;
    if (!o.visible || !(o.layers.mask & 1)) return;
    o.userData.reflection = true;
    const inst = mesh as THREE.InstancedMesh;
    if (inst.isInstancedMesh) {
      inst.computeBoundingBox();
      box.copy(inst.boundingBox!).applyMatrix4(inst.matrixWorld);
    } else box.setFromObject(o);
    if (!box.isEmpty()) o.layers.mask = reflectionMask(o.layers.mask, box);
  });
}

/** Whether the material reads texture coordinates. */
function usesUv(m: THREE.Material) {
  // a custom shader may read anything
  if ((m as THREE.ShaderMaterial).isShaderMaterial) return true;
  const t = m as THREE.MeshStandardMaterial & THREE.MeshPhysicalMaterial;
  return !!(
    t.map ||
    t.normalMap ||
    t.roughnessMap ||
    t.metalnessMap ||
    t.aoMap ||
    t.emissiveMap ||
    t.alphaMap ||
    t.bumpMap ||
    t.clearcoatNormalMap ||
    t.lightMap
  );
}

/** A float attribute holding `values` on each of `n` vertices. */
function constant(n: number, values: number[]) {
  const out = new Float32Array(n * values.length);
  for (let i = 0; i < n; i++) out.set(values, i * values.length);
  return new THREE.BufferAttribute(out, values.length);
}

/**
 * A plain float copy of an attribute with `size` components (models come
 * quantized and interleaved; merged geometry needs one layout).
 */
function float32(
  attr: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  size: number,
) {
  const out = new Float32Array(attr.count * size);
  const own = Math.min(size, attr.itemSize);
  for (let i = 0; i < attr.count; i++)
    for (let c = 0; c < own; c++) out[i * size + c] = attr.getComponent(i, c);
  return new THREE.BufferAttribute(out, size);
}

/**
 * A copy of the mesh's geometry in `toLocal` space, with one attribute
 * layout for all (indexed; position, normal, and uv where the material
 * reads it), so meshes of one material always merge together.
 */
function baked(mesh: THREE.Mesh, toLocal: THREE.Matrix4, uv: boolean) {
  const src = mesh.geometry;
  const at = src.attributes;
  const g = new THREE.BufferGeometry();
  const n = at.position.count;
  g.setAttribute("position", float32(at.position, 3));
  g.setAttribute(
    "normal",
    at.normal ? float32(at.normal, 3) : constant(n, [0, 0, 0]),
  );
  if (uv) g.setAttribute("uv", at.uv ? float32(at.uv, 2) : constant(n, [0, 0]));
  if (at.color) g.setAttribute("color", float32(at.color, 3));
  if (src.index) g.setIndex(src.index.clone());
  else g.setIndex([...Array(n).keys()]);
  if (!at.normal) g.computeVertexNormals();
  const m = new THREE.Matrix4().multiplyMatrices(toLocal, mesh.matrixWorld);
  g.applyMatrix4(m);
  // a mirrored transform turns the triangles inside out: flip them back
  if (m.determinant() < 0) {
    const idx = g.index!.array;
    for (let i = 0; i < idx.length; i += 3) {
      const t = idx[i + 1];
      idx[i + 1] = idx[i + 2];
      idx[i + 2] = t;
    }
  }
  return g;
}

interface Group {
  proto: THREE.Mesh;
  material: THREE.Material;
  layers: number;
  rigid: boolean;
  geos: THREE.BufferGeometry[];
}

/**
 * Draws the static part of its children as a few large meshes: every mesh
 * that does not move is baked into world space and merged with the others
 * that share its material and layers (one draw call each); the rigid pieces
 * the same way, as skinned meshes. The originals stay in the tree, hidden.
 * Models stream in after the room, so the merge is rebuilt (debounced)
 * whenever new meshes appear.
 *
 * Shadow casters are merged apart, into meshes only the sun's shadow camera
 * sees: its map is baked once, so they cost nothing per frame.
 *
 * Materials are shared, not copied: a colour or texture change on one (the
 * monitors, the neon) still shows on the merged mesh.
 */
export function StaticMerge({
  children,
  onMerged,
}: {
  children: ReactNode;
  /** After each rebuild: the static shadow map needs baking again. */
  onMerged?: () => void;
}) {
  const source = useRef<THREE.Group>(null);
  const target = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const done = useRef(onMerged);
  useEffect(() => void (done.current = onMerged));

  useEffect(() => {
    let built: THREE.Mesh[] = [];
    let bones: THREE.Bone[] = [];
    let materialsMade: THREE.Material[] = [];
    let last = "";
    let pending = "";
    const clear = () => {
      for (const m of built) {
        m.removeFromParent();
        m.geometry.dispose();
      }
      for (const b of bones) b.removeFromParent();
      for (const m of materialsMade) m.dispose();
      built = [];
      bones = [];
      materialsMade = [];
    };
    const rebuild = () => {
      const src = source.current;
      const dst = target.current;
      if (!src || !dst) return;
      if (assignShadowLayers(src)) done.current?.();
      const found: Found[] = [];
      const pieces: THREE.Object3D[] = [];
      collect(src, found, pieces);
      // what changed: new meshes, or ones swapped for others
      const key =
        found.map((f) => `${f.mesh.id}.${f.piece}`).join(",") +
        "|" +
        pieces.map((p) => p.id).join(",");
      if (key === last) {
        assignReflectionLayers(src);
        return;
      }
      // wait one more tick while models are still arriving
      if (key !== pending) {
        pending = key;
        return;
      }
      last = key;
      clear();

      src.updateMatrixWorld(true);
      dst.updateMatrixWorld(true);
      const toTarget = dst.matrixWorld.clone().invert();
      const toPiece = pieces.map((p) => p.matrixWorld.clone().invert());

      // materials of one class share one, with colour (and roughness,
      // metalness) per vertex
      const classes = new Map<string, Set<THREE.Material>>();
      for (const { mesh } of found) {
        const mat = mesh.material as THREE.Material;
        const c = colourClass(mat);
        if (!c) continue;
        let set = classes.get(c);
        if (!set) classes.set(c, (set = new Set()));
        set.add(mat);
      }
      const recolour = new Map<THREE.Material, THREE.Material>();
      for (const set of classes.values()) {
        if (set.size < 2) continue;
        const [proto] = set;
        const shared = sharedMaterial(proto);
        materialsMade.push(shared);
        for (const m of set) recolour.set(m, shared);
      }

      const groups = new Map<string, Group>();
      const casters = new Map<
        string,
        { material: THREE.Material; geos: THREE.BufferGeometry[] }
      >();
      const box = new THREE.Box3();
      for (const { mesh, piece } of found) {
        const own = mesh.material as THREE.Material;
        const mat = recolour.get(own) ?? own;
        const uv = usesUv(mat);
        const rigid = piece >= 0;
        if (mesh.castShadow) {
          // shadow casters apart, in world space where they stand now: the
          // sun's map is baked, so a turning chair keeps its resting shadow
          const cut = own.alphaTest > 0;
          const ck = [own.side, own.shadowSide, cut ? own.uuid : ""].join("/");
          let c = casters.get(ck);
          if (!c) {
            const proxy = cut
              ? own
              : new THREE.MeshBasicMaterial({
                  side: own.side,
                  ...(own.shadowSide !== null && {
                    shadowSide: own.shadowSide,
                  }),
                });
            if (!cut) materialsMade.push(proxy);
            casters.set(ck, (c = { material: proxy, geos: [] }));
          }
          const geo = baked(mesh, toTarget, cut && usesUv(own));
          geo.deleteAttribute("normal");
          geo.deleteAttribute("color");
          c.geos.push(geo);
        }
        const layers = reflectionMask(
          mesh.layers.mask,
          box.setFromObject(mesh),
        );
        const hasColour = mat !== own || !!mesh.geometry.attributes.color;
        const k = [
          mat.uuid,
          layers,
          mesh.receiveShadow ? 1 : 0,
          mesh.renderOrder,
          uv ? "uv" : "",
          hasColour ? "c" : "",
          rigid ? "r" : "",
        ].join("/");
        let g = groups.get(k);
        if (!g)
          groups.set(
            k,
            (g = { proto: mesh, material: mat, layers, rigid, geos: [] }),
          );
        const geo = baked(mesh, rigid ? toPiece[piece] : toTarget, uv);
        const n = geo.attributes.position.count;
        if (mat !== own) {
          // the original colour (linear, as material colours are), and the
          // surface where the shared material reads it per vertex
          const c = (own as THREE.MeshStandardMaterial).color;
          geo.setAttribute("color", constant(n, [c.r, c.g, c.b]));
          if (isStandard(own))
            geo.setAttribute(
              "pbr",
              constant(n, [own.roughness, own.metalness]),
            );
        }
        if (rigid) {
          const index = new Uint16Array(n * 4);
          const weight = new Float32Array(n * 4);
          for (let i = 0; i < n; i++) {
            index[i * 4] = piece;
            weight[i * 4] = 1;
          }
          geo.setAttribute("skinIndex", new THREE.BufferAttribute(index, 4));
          geo.setAttribute("skinWeight", new THREE.BufferAttribute(weight, 4));
        }
        g.geos.push(geo);
      }

      // one bone per rigid piece, riding on it: the scene's own matrix
      // update moves the bones, and with them the merged pieces
      let skeleton: THREE.Skeleton | null = null;
      if (pieces.length) {
        bones = pieces.map((p) => {
          const bone = new THREE.Bone();
          bone.userData.mergeBone = true;
          p.add(bone);
          return bone;
        });
        skeleton = new THREE.Skeleton(
          bones,
          bones.map(() => toTarget.clone()),
        );
      }

      const add = (
        geos: THREE.BufferGeometry[],
        material: THREE.Material,
        rigid: boolean,
        setup: (mesh: THREE.Mesh) => void,
      ) => {
        const geometry = geos.length === 1 ? geos[0] : mergeGeometries(geos);
        if (geos.length > 1) geos.forEach((g) => g.dispose());
        if (!geometry) return;
        geometry.computeBoundingSphere();
        const mesh =
          rigid && skeleton
            ? new THREE.SkinnedMesh(geometry, material)
            : new THREE.Mesh(geometry, material);
        setup(mesh);
        dst.add(mesh);
        mesh.updateMatrixWorld();
        mesh.matrixAutoUpdate = false;
        if (rigid && skeleton) {
          const skinned = mesh as THREE.SkinnedMesh;
          skinned.bind(skeleton, mesh.matrixWorld);
          // the pieces move: no bounds to cull against
          skinned.frustumCulled = false;
        }
        built.push(mesh);
      };
      for (const { proto, material, layers, rigid, geos } of groups.values())
        add(geos, material, rigid, (mesh) => {
          mesh.name = "merged";
          mesh.layers.mask = layers;
          mesh.receiveShadow = proto.receiveShadow;
          mesh.renderOrder = proto.renderOrder;
        });
      for (const { material, geos } of casters.values())
        add(geos, material, false, (mesh) => {
          // seen by the sun's shadow camera only, never drawn on screen
          mesh.name = "merged-caster";
          mesh.layers.set(STATIC_SHADOW_LAYER);
          mesh.castShadow = true;
        });
      for (const { mesh } of found) {
        mesh.visible = false;
        // a hidden original no longer needs its matrices refreshed each frame
        mesh.matrixAutoUpdate = false;
      }
      done.current?.();
      invalidate();
    };
    rebuild();
    const id = window.setInterval(rebuild, 250);
    return () => {
      window.clearInterval(id);
      clear();
    };
  }, [invalidate]);

  return (
    <>
      <group ref={source}>{children}</group>
      <group ref={target} />
    </>
  );
}
