import * as THREE from "three";
import { pbr } from "@/components/office3d/pbr";

/**
 * Shared PBR materials. Created once per page and reused by every mesh so
 * the GPU compiles each shader a single time.
 */
let shared: ReturnType<typeof create> | null = null;

function create() {
  const walnut = pbr("walnut", [1.6, 1]);
  return {
    walnut: new THREE.MeshPhysicalMaterial({
      ...walnut,
      color: "#8f6e5a",
      roughness: 0.9,
      aoMapIntensity: 0.6,
      clearcoat: 0.35,
      clearcoatRoughness: 0.35,
    }),
    /** Desk tops: a dark furniture-grade wood (2K), satin lacquered. */
    deskWood: new THREE.MeshPhysicalMaterial({
      ...pbr("desk", [1.35, 0.65]),
      color: "#d8c6b4",
      roughness: 0.85,
      normalScale: new THREE.Vector2(0.6, 0.6),
      clearcoat: 0.4,
      clearcoatRoughness: 0.28,
    }),
    walnutMatte: new THREE.MeshStandardMaterial({
      ...walnut,
      color: "#7d604f",
      roughness: 1,
      aoMapIntensity: 0.6,
    }),
    /** Honed beige marble for the credenza top (3.8 × 0.43 m face). */
    marbleSlab: new THREE.MeshPhysicalMaterial({
      ...pbr("marble", [2.6, 0.3]),
      color: "#e6ddd2",
      roughness: 0.75,
      clearcoat: 0.5,
      clearcoatRoughness: 0.18,
    }),
    /** The same stone on round table tops (≈0.8 m across). */
    marbleRound: new THREE.MeshPhysicalMaterial({
      ...pbr("marble", [0.55, 0.55]),
      color: "#e6ddd2",
      roughness: 0.75,
      clearcoat: 0.5,
      clearcoatRoughness: 0.18,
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
    /** Walls: honed light travertine in ≈1.4 × 2.1 m slabs. */
    plaster: new THREE.MeshStandardMaterial({
      ...pbr("travertine", [11, 2]),
      color: "#f2e9dd",
      roughness: 1,
      aoMapIntensity: 0.5,
    }),
    /** The joints between the slabs: a shade darker than the stone. */
    stoneJoint: new THREE.MeshStandardMaterial({
      color: "#8f7d68",
      roughness: 0.9,
    }),
    /**
     * Warm pale ceiling, so the top of the frame does not sink into black.
     * Nothing in the room lights it from below, so the light the floor and
     * walls bounce up is faked with a faint warm glow.
     */
    ceiling: new THREE.MeshStandardMaterial({
      color: "#b3a596",
      roughness: 0.95,
      emissive: "#5a4c3e",
      emissiveIntensity: 0.55,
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
    /** Chair leather: grain from a scanned normal map, tinted per chair. */
    leather: new THREE.MeshPhysicalMaterial({
      ...leatherDetail(),
      color: "#2a2522",
      roughness: 0.75,
      normalScale: new THREE.Vector2(0.7, 0.7),
      sheen: 0.4,
      sheenColor: new THREE.Color("#6b5a50"),
      sheenRoughness: 0.6,
    }),
    // deep olive bouclé: a cool accent against the walnut
    fabricSofa: new THREE.MeshPhysicalMaterial({
      ...pbr("wool", [2.5, 2.5]),
      color: "#7f8f74",
      roughness: 1,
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
      ...pbr("carpet", [3, 2.2]),
      color: "#5d8b88",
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

/** The leather set without its colour map: each chair keeps its own colour. */
function leatherDetail() {
  const { normalMap, roughnessMap } = pbr("leather", [2.2, 2.2]);
  return { normalMap, roughnessMap };
}

export function materials() {
  if (!shared) shared = create();
  return shared;
}

export type Materials = ReturnType<typeof materials>;
