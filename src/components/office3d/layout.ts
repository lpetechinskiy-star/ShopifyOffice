import type { AgentId } from "@/lib/agents/registry";

/**
 * Scene layout in metres. The camera looks at the back wall; agents sit
 * behind their desks facing the camera (+z), two rows of three.
 */
export const ROOM = {
  minX: -7.6,
  maxX: 7.6,
  backZ: -4.6,
  frontZ: 12,
  height: 4.2,
} as const;

/** The Command Board's wall screen (centre, size; z of its face). */
export const SCREEN = {
  x: 0,
  y: 2.6,
  w: 5.8,
  h: 2.32,
  z: ROOM.backZ + 0.09,
} as const;

export interface StationLayout {
  id: AgentId;
  /** Desk centre on the floor */
  x: number;
  z: number;
  /** Rotation around Y so the side desks angle slightly towards the centre */
  rotY: number;
  row: "back" | "front";
}

export const STATIONS: StationLayout[] = [
  { id: "product-hunter", x: -3.35, z: -1.25, rotY: 0.14, row: "back" },
  { id: "market-analyst", x: 0, z: -1.5, rotY: 0, row: "back" },
  { id: "supplier-manager", x: 3.35, z: -1.25, rotY: -0.14, row: "back" },
  { id: "ad-strategist", x: -3.65, z: 1.85, rotY: 0.18, row: "front" },
  { id: "profit-analyst", x: 0, z: 1.7, rotY: 0, row: "front" },
  { id: "store-manager", x: 3.65, z: 1.85, rotY: -0.18, row: "front" },
];

export const DESK = {
  width: 1.72,
  depth: 0.82,
  height: 0.75,
  top: 0.05,
} as const;
/**
 * Laptop centre in desk space (z, towards the agent is negative): close to
 * the desk edge, so a seated agent's hands rest on its keyboard.
 */
export const LAPTOP_Z = -0.24;

/** Where the character sits relative to the desk centre (local space) */
export const SEAT = { z: -0.72, height: 0.5 } as const;

/**
 * Home view: from the right of centre, turned towards the glazing, so the
 * view of Dubai fills the left of the frame while all six desks stay in.
 */
export const CAMERA = {
  position: [1.5, 3.65, 9.2] as [number, number, number],
  target: [-1.1, 0.85, -0.55] as [number, number, number],
  fov: 40,
} as const;

/**
 * Camera framing used when an agent is focused (click dolly and return).
 * Back-row desks are framed from above the front row so nobody blocks them.
 */
/**
 * A closer look at one desk while its side panel is open: a quarter of the
 * way back from the profile framing towards the home view, and moved to the
 * right so the person sits left of centre, clear of the panel.
 */
export function zoomFraming(s: StationLayout) {
  const f = focusFraming(s);
  const back = 0.25;
  const position = f.position.map(
    (v, i) => v + (CAMERA.position[i] - v) * back,
  ) as [number, number, number];
  const target = f.target.map((v, i) => v + (CAMERA.target[i] - v) * back) as [
    number,
    number,
    number,
  ];
  // the camera's right: (target − position) × up, flattened
  const dx = target[0] - position[0];
  const dz = target[2] - position[2];
  const len = Math.hypot(dx, dz) || 1;
  const rx = -dz / len;
  const rz = dx / len;
  const shift = 0.32;
  position[0] += rx * shift;
  position[2] += rz * shift;
  target[0] += rx * shift;
  target[2] += rz * shift;
  return { position, target };
}

export function focusFraming(s: StationLayout) {
  const back = s.row === "back";
  return {
    position: [s.x * 0.86, back ? 2.55 : 2.05, s.z + (back ? 2.7 : 3.2)] as [
      number,
      number,
      number,
    ],
    target: [s.x, 1.0, s.z - 0.3] as [number, number, number],
  };
}
