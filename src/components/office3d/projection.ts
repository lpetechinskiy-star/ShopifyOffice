import * as THREE from "three";
import type { AgentId } from "@/lib/agents/registry";
import {
  DESK,
  SEAT,
  STATIONS,
  type StationLayout,
} from "@/components/office3d/layout";
import { SCREEN } from "@/components/office3d/environment";

/**
 * Maps points of the 3D office onto the DOM overlay: name plates, hover
 * cards, click targets and the Command Board all follow the real camera,
 * so the interface stays glued to the scene while the camera moves.
 */

export interface Point2 {
  x: number;
  y: number;
}

export interface StationProjection {
  id: AgentId;
  plate: Point2;
  head: Point2;
  box: { x: number; y: number; w: number; h: number };
  /** Depth from the camera, used to order overlapping hit areas */
  depth: number;
}

export interface SceneProjection {
  width: number;
  height: number;
  stations: StationProjection[];
  /** Command Board corners: top-left, top-right, bottom-right, bottom-left */
  board: [Point2, Point2, Point2, Point2];
}

const local = new THREE.Vector3();
const world = new THREE.Vector3();
const euler = new THREE.Euler();
const quat = new THREE.Quaternion();

function toWorld(
  s: StationLayout,
  x: number,
  y: number,
  z: number,
  out = world,
) {
  quat.setFromEuler(euler.set(0, s.rotY, 0));
  return out
    .set(x, y, z)
    .applyQuaternion(quat)
    .add(local.set(s.x, 0, s.z));
}

function project(
  camera: THREE.Camera,
  v: THREE.Vector3,
  w: number,
  h: number,
): Point2 {
  const p = v.clone().project(camera);
  return { x: (p.x * 0.5 + 0.5) * w, y: (-p.y * 0.5 + 0.5) * h };
}

const BOX_X = [-DESK.width / 2 - 0.05, DESK.width / 2 + 0.05];
const BOX_Y = [0.3, 1.46];
const BOX_Z = [SEAT.z - 0.12, DESK.depth / 2 + 0.02];

export function projectScene(
  camera: THREE.Camera,
  width: number,
  height: number,
): SceneProjection {
  camera.updateMatrixWorld();
  const stations = STATIONS.map((s) => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const x of BOX_X)
      for (const y of BOX_Y)
        for (const z of BOX_Z) {
          const p = project(camera, toWorld(s, x, y, z), width, height);
          minX = Math.min(minX, p.x);
          minY = Math.min(minY, p.y);
          maxX = Math.max(maxX, p.x);
          maxY = Math.max(maxY, p.y);
        }
    const plate = project(
      camera,
      toWorld(s, 0, 0.44, DESK.depth / 2 + 0.03),
      width,
      height,
    );
    const head = project(
      camera,
      toWorld(s, 0, 1.52, SEAT.z + 0.14),
      width,
      height,
    );
    const depth = toWorld(s, 0, 0.8, 0).distanceTo(camera.position);
    return {
      id: s.id,
      plate,
      head,
      box: { x: minX, y: minY, w: maxX - minX, h: maxY - minY },
      depth,
    };
  });
  const z = SCREEN.z + 0.012;
  const hw = SCREEN.w / 2;
  const hh = SCREEN.h / 2;
  const board = [
    project(
      camera,
      new THREE.Vector3(SCREEN.x - hw, SCREEN.y + hh, z),
      width,
      height,
    ),
    project(
      camera,
      new THREE.Vector3(SCREEN.x + hw, SCREEN.y + hh, z),
      width,
      height,
    ),
    project(
      camera,
      new THREE.Vector3(SCREEN.x + hw, SCREEN.y - hh, z),
      width,
      height,
    ),
    project(
      camera,
      new THREE.Vector3(SCREEN.x - hw, SCREEN.y - hh, z),
      width,
      height,
    ),
  ] as SceneProjection["board"];
  return { width, height, stations, board };
}

/* ------------------------------------------------------------------ */
/* CSS perspective mapping (rectangle → projected quad)                */
/* ------------------------------------------------------------------ */

type M3 = number[];

function adj(m: M3): M3 {
  return [
    m[4] * m[8] - m[5] * m[7],
    m[2] * m[7] - m[1] * m[8],
    m[1] * m[5] - m[2] * m[4],
    m[5] * m[6] - m[3] * m[8],
    m[0] * m[8] - m[2] * m[6],
    m[2] * m[3] - m[0] * m[5],
    m[3] * m[7] - m[4] * m[6],
    m[1] * m[6] - m[0] * m[7],
    m[0] * m[4] - m[1] * m[3],
  ];
}

function mulMM(a: M3, b: M3): M3 {
  const c: M3 = [];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      let s = 0;
      for (let k = 0; k < 3; k++) s += a[3 * i + k] * b[3 * k + j];
      c[3 * i + j] = s;
    }
  return c;
}

function mulMV(m: M3, v: number[]) {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}

function basis(p: Point2[]): M3 {
  const m = [p[0].x, p[1].x, p[2].x, p[0].y, p[1].y, p[2].y, 1, 1, 1];
  const v = mulMV(adj(m), [p[3].x, p[3].y, 1]);
  return mulMM(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]);
}

/** CSS matrix3d that maps a w×h box (origin top-left) onto the quad. */
export function quadTransform(
  w: number,
  h: number,
  quad: SceneProjection["board"],
) {
  const src = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
  const t = mulMM(basis(quad), adj(basis(src)));
  const n = t.map((v) => v / t[8]);
  return `matrix3d(${n[0]},${n[3]},0,${n[6]},${n[1]},${n[4]},0,${n[7]},0,0,1,0,${n[2]},${n[5]},0,${n[8]})`;
}
