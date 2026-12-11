import type { AgentId } from "@/lib/agents/registry";
import {
  DESK,
  SCREEN,
  SEAT,
  STATIONS,
  type StationLayout,
} from "@/components/office3d/layout";

/**
 * Maps points of the 3D office onto the DOM overlay: name plates, hover
 * cards, click targets and the Command Board all follow the real camera,
 * so the interface stays glued to the scene while the camera moves.
 *
 * Plain arithmetic on purpose: the overlay is drawn (from the home view)
 * before three.js has loaded, so this module must not import it.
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

type Vec3 = readonly [number, number, number];

/** A camera as the overlay needs it: where it is and its view-projection. */
export interface ProjectionCamera {
  eye: Vec3;
  /** projection × view, column-major (three's Matrix4.elements order) */
  viewProj: ArrayLike<number>;
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}
function dot(a: Vec3, b: Vec3) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function norm(a: Vec3): Vec3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

/** The aspect the office is composed for (the poster is rendered at it). */
export const DESIGN_ASPECT = 2;

/**
 * Vertical field of view that keeps the composed width in frame: on a frame
 * narrower than the design aspect the camera opens up vertically instead of
 * cropping the outer desks; on a wider one it keeps the vertical view.
 */
export function fitFov(fovDeg: number, aspect: number): number {
  if (!(aspect > 0) || aspect >= DESIGN_ASPECT) return fovDeg;
  const half = Math.tan((fovDeg * Math.PI) / 360) * (DESIGN_ASPECT / aspect);
  return (Math.atan(half) * 360) / Math.PI;
}

/** The camera a perspective lookAt produces (as three's PerspectiveCamera). */
export function lookAtCamera(
  eye: Vec3,
  target: Vec3,
  fovDeg: number,
  aspect: number,
  near = 0.05,
  far = 80,
): ProjectionCamera {
  const z = norm(sub(eye, target));
  const x = norm(cross([0, 1, 0], z));
  const y = cross(z, x);
  // view matrix (inverse of the camera's world matrix), column-major
  const v = [
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -dot(x, eye), -dot(y, eye), -dot(z, eye), 1,
  ]; // prettier-ignore
  const f = 1 / Math.tan((fovDeg * Math.PI) / 360);
  const p = [
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, -(far + near) / (far - near), -1,
    0, 0, (-2 * far * near) / (far - near), 0,
  ]; // prettier-ignore
  const m: number[] = [];
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += p[k * 4 + r] * v[c * 4 + k];
      m[c * 4 + r] = s;
    }
  return { eye, viewProj: m };
}

function toWorld(s: StationLayout, x: number, y: number, z: number): Vec3 {
  const c = Math.cos(s.rotY);
  const n = Math.sin(s.rotY);
  return [s.x + x * c + z * n, y, s.z - x * n + z * c];
}

function project(cam: ProjectionCamera, v: Vec3, w: number, h: number): Point2 {
  const m = cam.viewProj;
  const cx = m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12];
  const cy = m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13];
  const cw = m[3] * v[0] + m[7] * v[1] + m[11] * v[2] + m[15];
  return { x: ((cx / cw) * 0.5 + 0.5) * w, y: ((-cy / cw) * 0.5 + 0.5) * h };
}

const BOX_X = [-DESK.width / 2 - 0.05, DESK.width / 2 + 0.05];
const BOX_Y = [0.3, 1.46];
const BOX_Z = [SEAT.z - 0.12, DESK.depth / 2 + 0.02];

export function projectScene(
  camera: ProjectionCamera,
  width: number,
  height: number,
): SceneProjection {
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
    const d = sub(toWorld(s, 0, 0.8, 0), camera.eye);
    return {
      id: s.id,
      plate,
      head,
      box: { x: minX, y: minY, w: maxX - minX, h: maxY - minY },
      depth: Math.hypot(d[0], d[1], d[2]),
    };
  });
  const z = SCREEN.z + 0.012;
  const hw = SCREEN.w / 2;
  const hh = SCREEN.h / 2;
  const corner = (x: number, y: number) =>
    project(camera, [SCREEN.x + x, SCREEN.y + y, z], width, height);
  const board = [
    corner(-hw, hh),
    corner(hw, hh),
    corner(hw, -hh),
    corner(-hw, -hh),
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
