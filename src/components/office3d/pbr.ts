import * as THREE from "three";

/**
 * Photo-scanned PBR sets (CC0, see public/office/CREDITS.md) stored as webp in
 * public/office/tex: `<name>_color`, `<name>_normal` (OpenGL convention) and
 * `<name>_arm` (R = ambient occlusion, G = roughness, B = metalness).
 *
 * Textures load in the background; materials are built with them from the
 * start so each shader compiles once, and the frame is redrawn when an image
 * arrives (the canvas renders on demand).
 */
export type PbrName =
  | "parquet"
  | "walnut"
  | "marble"
  | "wool"
  | "carpet"
  | "travertine"
  | "desk"
  | "leather";

export interface PbrSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
  aoMap: THREE.Texture;
}

const listeners = new Set<() => void>();
let loader: THREE.TextureLoader | null = null;

/** Redraw whenever a texture finishes loading. Returns an unsubscribe. */
export function onTextureLoaded(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

interface FileEntry {
  base: THREE.Texture;
  /**
   * Copies with their own repeat. They share the image (one download) and,
   * as their sampler settings match, one GPU texture: three keys uploads by
   * image and sampler, and the repeat is only a uniform.
   */
  copies: THREE.Texture[];
}
const files = new Map<string, FileEntry>();

function file(path: string, color: boolean) {
  let entry = files.get(path);
  if (!entry) {
    loader ??= new THREE.TextureLoader();
    const fresh: FileEntry = { base: null!, copies: [] };
    fresh.base = loader.load(path, () => {
      for (const t of fresh.copies) t.needsUpdate = true;
      listeners.forEach((fn) => fn());
    });
    files.set(path, fresh);
    entry = fresh;
  }
  const t = entry.base.clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  // mipmapped (three's default for loaded images) and as anisotropic as the
  // GPU allows: three clamps 16 to the device maximum
  t.anisotropy = 16;
  // clone() marks the copy for upload; with no image yet that only floods the
  // console, so it waits for the load callback instead
  if (!entry.base.image) {
    t.version = 0;
    entry.copies.push(t);
  }
  return t;
}

/** One PBR set tiled `repeat` times across a 0..1 UV range. */
export function pbr(
  name: PbrName,
  repeat: [number, number] = [1, 1],
  rotation = 0,
): PbrSet {
  const dir = `/office/tex/${name}`;
  const map = file(`${dir}_color.webp`, true);
  const normalMap = file(`${dir}_normal.webp`, false);
  const arm = file(`${dir}_arm.webp`, false);
  for (const t of [map, normalMap, arm]) {
    t.repeat.set(repeat[0], repeat[1]);
    t.rotation = rotation;
    t.center.set(0.5, 0.5);
  }
  return { map, normalMap, roughnessMap: arm, aoMap: arm };
}

/** Full anisotropic filtering on every map of a loaded material. */
export function sharpen(material: THREE.Material) {
  const m = material as THREE.MeshStandardMaterial;
  for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.aoMap])
    if (t && t.anisotropy < 16) {
      t.anisotropy = 16;
      t.needsUpdate = true;
    }
}
