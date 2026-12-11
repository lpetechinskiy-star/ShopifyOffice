"use client";

import * as THREE from "three";

/**
 * Soft contact shadows: a blurred dark disc on the floor (or shelf) under
 * desks, chairs and pots, where the sun's shadow map is too coarse to ground
 * them. One shared, mipmapped gradient texture and one multiply-blended
 * material: multiplying is order independent, so StaticMerge folds every
 * blob in the room into a single draw call.
 */
let shared: {
  material: THREE.MeshBasicMaterial;
  geometry: THREE.PlaneGeometry;
} | null = null;

function blob() {
  if (shared) return shared;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  const grad = g.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2,
  );
  // multiply factors (linear): darkest at the centre, none at the rim
  grad.addColorStop(0, "rgb(128,128,128)");
  grad.addColorStop(0.35, "rgb(160,158,156)");
  grad.addColorStop(0.7, "rgb(222,221,220)");
  grad.addColorStop(1, "rgb(255,255,255)");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.NoColorSpace;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.anisotropy = 16;
  const material = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    blending: THREE.MultiplyBlending,
    premultipliedAlpha: true,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const geometry = new THREE.PlaneGeometry(1, 1);
  geometry.rotateX(-Math.PI / 2);
  shared = { material, geometry };
  return shared;
}

/** A soft shadow `width` × `depth` metres, lying at `position` (its base). */
export function ContactBlob({
  width,
  depth = width,
  position = [0, 0, 0],
}: {
  width: number;
  depth?: number;
  position?: [number, number, number];
}) {
  const { material, geometry } = blob();
  return (
    <mesh
      geometry={geometry}
      material={material}
      position={[position[0], position[1] + 0.003, position[2]]}
      scale={[width, 1, depth]}
      renderOrder={-1}
    />
  );
}
