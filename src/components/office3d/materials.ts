import * as THREE from "three";
import { noiseTexture, walnutTexture } from "@/components/office3d/textures";

/**
 * Shared PBR materials. Created once per page and reused by every mesh so
 * the GPU compiles each shader a single time.
 */
let shared: ReturnType<typeof create> | null = null;

function create() {
  const walnut = walnutTexture();
  const plaster = noiseTexture(5, "#8a8580", 18);
  return {
    walnut: new THREE.MeshPhysicalMaterial({
      map: walnut,
      color: "#c9b4a0",
      roughness: 0.42,
      clearcoat: 0.35,
      clearcoatRoughness: 0.35,
    }),
    walnutMatte: new THREE.MeshStandardMaterial({
      map: walnut,
      color: "#a8927e",
      roughness: 0.7,
    }),
    lacquer: new THREE.MeshPhysicalMaterial({
      color: "#1f1d1c",
      roughness: 0.38,
      clearcoat: 0.6,
      clearcoatRoughness: 0.25,
    }),
    graphite: new THREE.MeshStandardMaterial({
      color: "#2b2927",
      roughness: 0.72,
    }),
    plaster: new THREE.MeshStandardMaterial({
      color: "#3a3633",
      map: plaster,
      roughness: 0.92,
    }),
    ceiling: new THREE.MeshStandardMaterial({
      color: "#1f1d1b",
      roughness: 0.95,
    }),
    bronze: new THREE.MeshStandardMaterial({
      color: "#5a4a3a",
      metalness: 0.85,
      roughness: 0.38,
    }),
    // dark titanium bezel of the wall TV
    tvFrame: new THREE.MeshStandardMaterial({
      color: "#26272a",
      metalness: 0.9,
      roughness: 0.3,
    }),
    blackMetal: new THREE.MeshStandardMaterial({
      color: "#151515",
      metalness: 0.7,
      roughness: 0.42,
    }),
    /** Window frame: dark anodised bronze, softer than black metal. */
    frame: new THREE.MeshStandardMaterial({
      color: "#5a534b",
      metalness: 0.35,
      roughness: 0.55,
    }),
    aluminium: new THREE.MeshStandardMaterial({
      color: "#8d9094",
      metalness: 0.92,
      roughness: 0.32,
    }),
    darkAluminium: new THREE.MeshStandardMaterial({
      color: "#4a4c50",
      metalness: 0.9,
      roughness: 0.36,
    }),
    leather: new THREE.MeshPhysicalMaterial({
      color: "#2a2522",
      roughness: 0.55,
      sheen: 0.4,
      sheenColor: new THREE.Color("#6b5a50"),
      sheenRoughness: 0.6,
    }),
    // deep olive bouclé: a cool accent against the walnut
    fabricSofa: new THREE.MeshPhysicalMaterial({
      color: "#4f5a48",
      map: noiseTexture(29, "#9a9a9a", 34),
      roughness: 0.95,
      sheen: 1,
      sheenColor: new THREE.Color("#a7b89a"),
      sheenRoughness: 0.6,
    }),
    brushedMetal: new THREE.MeshStandardMaterial({
      color: "#9a9c9e",
      metalness: 0.85,
      roughness: 0.3,
    }),
    lampShade: new THREE.MeshStandardMaterial({
      color: "#1d2a26",
      metalness: 0.4,
      roughness: 0.45,
      side: THREE.DoubleSide,
    }),
    clockFace: new THREE.MeshStandardMaterial({
      color: "#e9e3d8",
      roughness: 0.6,
    }),
    clockHand: new THREE.MeshBasicMaterial({ color: "#c2552f" }),
    ceramicLight: new THREE.MeshPhysicalMaterial({
      color: "#d9d2c6",
      roughness: 0.38,
      clearcoat: 0.4,
    }),
    ceramicDark: new THREE.MeshPhysicalMaterial({
      color: "#2e2c2a",
      roughness: 0.45,
      clearcoat: 0.3,
    }),
    terracotta: new THREE.MeshStandardMaterial({
      color: "#8a5a43",
      roughness: 0.85,
    }),
    soil: new THREE.MeshStandardMaterial({ color: "#2a1f18", roughness: 1 }),
    leaf: new THREE.MeshStandardMaterial({
      color: "#ffffff",
      roughness: 0.55,
      side: THREE.DoubleSide,
    }),
    stem: new THREE.MeshStandardMaterial({ color: "#3d4a2c", roughness: 0.7 }),
    paper: new THREE.MeshStandardMaterial({
      color: "#e8e2d6",
      roughness: 0.85,
    }),
    cardboard: new THREE.MeshStandardMaterial({
      color: "#a47c55",
      roughness: 0.9,
    }),
    tape: new THREE.MeshStandardMaterial({ color: "#c9a878", roughness: 0.5 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: "#9fb4c2",
      roughness: 0.05,
      metalness: 0,
      transmission: 0,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
    }),
    screenOff: new THREE.MeshPhysicalMaterial({
      color: "#050607",
      roughness: 0.15,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
    }),
    wallScreen: new THREE.MeshBasicMaterial({ color: "#0b1110" }),
    rug: new THREE.MeshStandardMaterial({
      color: "#2f4a4a",
      map: noiseTexture(17, "#7a7068", 30),
      roughness: 1,
    }),
    warmLight: new THREE.MeshBasicMaterial({
      color: new THREE.Color("#ffc58a").multiplyScalar(2.2),
      toneMapped: false,
    }),
    brandMark: new THREE.MeshBasicMaterial({
      color: new THREE.Color("#95bf47").multiplyScalar(1.2),
      toneMapped: false,
    }),
    coolLight: new THREE.MeshBasicMaterial({
      color: new THREE.Color("#e9eef2").multiplyScalar(1.6),
      toneMapped: false,
    }),
  };
}

export function materials() {
  if (!shared) shared = create();
  return shared;
}

export type Materials = ReturnType<typeof materials>;
