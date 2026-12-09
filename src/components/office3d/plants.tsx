"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { materials } from "@/components/office3d/materials";
import { rng } from "@/components/office3d/textures";

/**
 * Procedural plants: leaves are folded, tapered blades placed with
 * instancing, so a whole palm is two draw calls.
 */

/** A folded lanceolate leaf along +X, base at the origin. */
function leafGeometry(width = 0.22, fold = 0.18, curl = 0.12, segs = 8) {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const w =
      Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.08)), 0.75) * width * 0.5;
    const y = -curl * t * t;
    const shade = 0.72 + 0.28 * t;
    // left edge, midrib (raised), right edge
    pos.push(t, y, -w, t, y + w * fold * 2, 0, t, y, w);
    for (let k = 0; k < 3; k++)
      col.push(
        shade * (k === 1 ? 1.08 : 1),
        shade * (k === 1 ? 1.06 : 1),
        shade,
      );
    if (i < segs) {
      const a = i * 3;
      const b = a + 3;
      idx.push(
        a,
        b,
        a + 1,
        a + 1,
        b,
        b + 1,
        a + 1,
        b + 1,
        a + 2,
        a + 2,
        b + 1,
        b + 2,
      );
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const leafMat = () => {
  const m = materials().leaf.clone();
  m.vertexColors = true;
  return m;
};

function Pot({
  radius,
  height,
  material = "ceramicDark",
}: {
  radius: number;
  height: number;
  material?: "ceramicDark" | "ceramicLight" | "terracotta";
}) {
  const m = materials();
  const geo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(radius * 0.78, 0),
      new THREE.Vector2(radius * 0.95, height * 0.25),
      new THREE.Vector2(radius, height * 0.92),
      new THREE.Vector2(radius * 0.97, height),
      new THREE.Vector2(radius * 0.9, height * 0.97),
    ];
    return new THREE.LatheGeometry(pts, 40);
  }, [radius, height]);
  return (
    <group>
      <mesh geometry={geo} material={m[material]} castShadow receiveShadow />
      <mesh
        position={[0, height * 0.93, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={m.soil}
      >
        <circleGeometry args={[radius * 0.9, 32]} />
      </mesh>
    </group>
  );
}

/** Kentia-style palm: arching fronds with paired leaflets. */
export function Palm({
  seed = 1,
  height = 2.2,
  potRadius = 0.32,
}: {
  seed?: number;
  height?: number;
  potRadius?: number;
}) {
  const potH = potRadius * 1.5;
  const { leaflets, stems } = useMemo(() => {
    const r = rng(seed);
    const geo = leafGeometry(0.16, 0.22, 0.05);
    const fronds = 9;
    const mats: THREE.Matrix4[] = [];
    const colors: THREE.Color[] = [];
    const stemGeos: THREE.BufferGeometry[] = [];
    for (let f = 0; f < fronds; f++) {
      const ang = (f / fronds) * Math.PI * 2 + r() * 0.5;
      const tilt = 0.25 + r() * 0.55;
      const len = height * (0.55 + r() * 0.35);
      const dir = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
      const p0 = new THREE.Vector3(0, potH, 0);
      const p1 = p0
        .clone()
        .addScaledVector(dir, len * 0.25 * tilt)
        .add(new THREE.Vector3(0, len * 0.65, 0));
      const p2 = p0
        .clone()
        .addScaledVector(dir, len * (0.55 + tilt * 0.4))
        .add(new THREE.Vector3(0, len * (0.55 - tilt * 0.45), 0));
      const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
      stemGeos.push(new THREE.TubeGeometry(curve, 16, 0.008, 5, false));
      const pairs = 22;
      for (let i = 3; i < pairs; i++) {
        const t = i / pairs;
        const p = curve.getPoint(t);
        const tan = curve.getTangent(t).normalize();
        const side = new THREE.Vector3()
          .crossVectors(tan, new THREE.Vector3(0, 1, 0))
          .normalize();
        const leafLen =
          (0.42 * Math.sin(Math.PI * (0.15 + t * 0.85)) + 0.08) *
          (height / 2.2);
        for (const s of [-1, 1]) {
          const out = side
            .clone()
            .multiplyScalar(s)
            .addScaledVector(tan, 0.35)
            .add(new THREE.Vector3(0, -0.55 - t * 0.4, 0))
            .normalize();
          const q = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(1, 0, 0),
            out,
          );
          const roll = new THREE.Quaternion().setFromAxisAngle(
            out,
            s * (0.4 + r() * 0.3),
          );
          q.premultiply(roll);
          const mtx = new THREE.Matrix4().compose(
            p,
            q,
            new THREE.Vector3(leafLen, 1, leafLen * 0.55),
          );
          mats.push(mtx);
          const c = new THREE.Color().setHSL(
            0.27 + r() * 0.04,
            0.42 + r() * 0.12,
            0.2 + r() * 0.07,
          );
          colors.push(c);
        }
      }
    }
    const inst = new THREE.InstancedMesh(geo, leafMat(), mats.length);
    mats.forEach((m, i) => {
      inst.setMatrixAt(i, m);
      inst.setColorAt(i, colors[i]);
    });
    inst.castShadow = true;
    inst.receiveShadow = true;
    return { leaflets: inst, stems: mergeGeometries(stemGeos) };
  }, [seed, height, potH]);
  const m = materials();
  return (
    <group>
      <Pot radius={potRadius} height={potH} />
      <mesh geometry={stems} material={m.stem} />
      <primitive object={leaflets} />
    </group>
  );
}

/** Snake plant: upright banded blades. */
export function SnakePlant({
  seed = 4,
  height = 0.9,
  potRadius = 0.2,
  pot = "ceramicLight" as const,
}: {
  seed?: number;
  height?: number;
  potRadius?: number;
  pot?: "ceramicLight" | "ceramicDark" | "terracotta";
}) {
  const potH = potRadius * 1.4;
  const geo = useMemo(() => {
    const r = rng(seed);
    const parts: THREE.BufferGeometry[] = [];
    const blades = 13;
    for (let b = 0; b < blades; b++) {
      const ang = r() * Math.PI * 2;
      const off = r() * potRadius * 0.55;
      const h = height * (0.55 + r() * 0.45);
      const w = 0.045 + r() * 0.03;
      const lean = (r() - 0.5) * 0.35;
      const segs = 10;
      const pos: number[] = [];
      const col: number[] = [];
      const idx: number[] = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const width =
          w * Math.pow(1 - t, 0.6) * (0.8 + 0.4 * Math.sin(t * Math.PI));
        const x = Math.sin(t * 1.3) * lean * h * 0.3;
        const y = t * h;
        const band = 0.5 + 0.5 * Math.sin(t * 46 + b);
        const g = 0.16 + band * 0.08;
        pos.push(x - width, y, 0, x, y, width * 0.35, x + width, y, 0);
        col.push(0.55, 0.62, 0.3, g * 0.9, g * 1.7, g * 0.9, 0.55, 0.62, 0.3);
        if (i < segs) {
          const a = i * 3;
          const c = a + 3;
          idx.push(
            a,
            c,
            a + 1,
            a + 1,
            c,
            c + 1,
            a + 1,
            c + 1,
            a + 2,
            a + 2,
            c + 1,
            c + 2,
          );
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx);
      g.rotateY(ang);
      g.translate(Math.cos(ang) * off, potH * 0.92, Math.sin(ang) * off);
      parts.push(g);
    }
    const merged = mergeGeometries(parts)!;
    merged.computeVertexNormals();
    return merged;
  }, [seed, height, potRadius, potH]);
  const mat = useMemo(() => leafMat(), []);
  return (
    <group>
      <Pot radius={potRadius} height={potH} material={pot} />
      <mesh geometry={geo} material={mat} castShadow />
    </group>
  );
}

/** Olive / ficus tree: slender trunk with a loose canopy of small leaves. */
export function LeafTree({
  seed = 9,
  height = 1.9,
  potRadius = 0.28,
}: {
  seed?: number;
  height?: number;
  potRadius?: number;
}) {
  const potH = potRadius * 1.45;
  const { leaves, trunk } = useMemo(() => {
    const r = rng(seed);
    const geo = leafGeometry(0.42, 0.25, 0.08, 6);
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, potH * 0.9, 0),
      new THREE.Vector3(0.04, height * 0.4, 0.02),
      new THREE.Vector3(-0.03, height * 0.7, -0.02),
      new THREE.Vector3(0.02, height * 0.92, 0),
    ]);
    const trunkGeo = new THREE.TubeGeometry(trunkCurve, 20, 0.025, 7, false);
    const count = 420;
    const inst = new THREE.InstancedMesh(geo, leafMat(), count);
    const center = new THREE.Vector3(0, height * 0.78, 0);
    for (let i = 0; i < count; i++) {
      const u = r() * Math.PI * 2;
      const v = Math.acos(2 * r() - 1);
      const rad = Math.cbrt(r()) * height * 0.26;
      const p = new THREE.Vector3(
        Math.sin(v) * Math.cos(u) * rad * 1.15,
        Math.cos(v) * rad * 0.85,
        Math.sin(v) * Math.sin(u) * rad,
      ).add(center);
      const out = p
        .clone()
        .sub(center)
        .normalize()
        .add(
          new THREE.Vector3(
            (r() - 0.5) * 0.8,
            -0.35 + r() * 0.5,
            (r() - 0.5) * 0.8,
          ),
        )
        .normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(1, 0, 0),
        out,
      );
      q.premultiply(
        new THREE.Quaternion().setFromAxisAngle(out, r() * Math.PI),
      );
      const s = 0.08 + r() * 0.05;
      inst.setMatrixAt(
        i,
        new THREE.Matrix4().compose(p, q, new THREE.Vector3(s, 1, s)),
      );
      inst.setColorAt(
        i,
        new THREE.Color().setHSL(
          0.25 + r() * 0.05,
          0.35 + r() * 0.15,
          0.18 + r() * 0.1,
        ),
      );
    }
    inst.castShadow = true;
    return { leaves: inst, trunk: trunkGeo };
  }, [seed, height, potH]);
  const m = materials();
  return (
    <group>
      <Pot radius={potRadius} height={potH} material="ceramicLight" />
      <mesh geometry={trunk} material={m.bronze} castShadow />
      <primitive object={leaves} />
    </group>
  );
}

/** Small desk succulent / rosette in a ceramic cup. */
export function Succulent({
  seed = 2,
  scale = 1,
}: {
  seed?: number;
  scale?: number;
}) {
  const inst = useMemo(() => {
    const r = rng(seed);
    const geo = leafGeometry(0.5, 0.35, -0.02, 5);
    const n = 26;
    const mesh = new THREE.InstancedMesh(geo, leafMat(), n);
    for (let i = 0; i < n; i++) {
      const ring = i / n;
      const ang = i * 2.39996;
      const up = 0.25 + ring * 1.0;
      const out = new THREE.Vector3(
        Math.cos(ang),
        up,
        Math.sin(ang),
      ).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(1, 0, 0),
        out,
      );
      const s = 0.07 * (1.1 - ring * 0.6);
      mesh.setMatrixAt(
        i,
        new THREE.Matrix4().compose(
          new THREE.Vector3(0, 0.07, 0),
          q,
          new THREE.Vector3(s, 1, s),
        ),
      );
      mesh.setColorAt(
        i,
        new THREE.Color().setHSL(0.3 + r() * 0.05, 0.25, 0.32 + ring * 0.12),
      );
    }
    return mesh;
  }, [seed]);
  return (
    <group scale={scale}>
      <Pot radius={0.05} height={0.075} material="ceramicLight" />
      <primitive object={inst} />
    </group>
  );
}
