"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Billboard, Sparkles } from "@react-three/drei";
import { ROOM } from "@/components/office3d/layout";
import { materials } from "@/components/office3d/materials";
import { RIGID } from "@/components/office3d/static-merge";

/**
 * Small living details. Everything here is deliberately cheap: no extra
 * real-time lights, a handful of draw calls, one shader per effect shared by
 * every instance. Light "pools" are additive decals, not lamps that shade
 * the whole scene.
 */

/** Where the low sun sits (also used by the key light in lighting.tsx). */
export const SUN_POSITION: [number, number, number] = [-14, 5.2, -4.5];
const SUN_DIR = new THREE.Vector3(...SUN_POSITION).negate().normalize();

/* ------------------------------------------------------------------ */
/* Desk lamp with a warm pool of light on the desk                     */
/* ------------------------------------------------------------------ */

let poolMaterial: THREE.MeshBasicMaterial | null = null;
function lightPool() {
  if (poolMaterial) return poolMaterial;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.55)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(c);
  poolMaterial = new THREE.MeshBasicMaterial({
    map,
    color: new THREE.Color("#ffb46e").multiplyScalar(0.55),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  return poolMaterial;
}

/** Brushed-metal task lamp; sits at the agent's left, head over the desk. */
export function DeskLamp() {
  const m = materials();
  return (
    <group>
      <mesh position={[0, 0.008, 0]} material={m.brushedMetal} castShadow>
        <cylinderGeometry args={[0.06, 0.07, 0.016, 24]} />
      </mesh>
      {/* lower and upper arm */}
      <mesh
        position={[0.02, 0.2, 0.04]}
        rotation={[0.25, 0, -0.12]}
        material={m.brushedMetal}
        castShadow
      >
        <cylinderGeometry args={[0.007, 0.007, 0.4, 8]} />
      </mesh>
      <mesh
        position={[0.1, 0.4, 0.17]}
        rotation={[1.15, 0, -0.55]}
        material={m.brushedMetal}
        castShadow
      >
        <cylinderGeometry args={[0.006, 0.006, 0.3, 8]} />
      </mesh>
      {/* shade, open side down, with the bulb face */}
      <group position={[0.19, 0.42, 0.28]} rotation={[0.35, 0, -0.25]}>
        <mesh material={m.lampShade} castShadow>
          <cylinderGeometry args={[0.03, 0.065, 0.09, 24, 1, true]} />
        </mesh>
        <mesh
          position={[0, -0.04, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          material={m.warmLight}
        >
          <circleGeometry args={[0.058, 24]} />
        </mesh>
      </group>
      {/* the pool it throws on the desk */}
      <mesh
        position={[0.26, 0.003, 0.36]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={lightPool()}
      >
        <planeGeometry args={[0.75, 0.6]} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Steam over a mug                                                    */
/* ------------------------------------------------------------------ */

let steamMaterial: THREE.ShaderMaterial | null = null;
function steam() {
  if (steamMaterial) return steamMaterial;
  steamMaterial = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vSeed = fract(sin(dot(w.xz, vec2(12.9898, 78.233))) * 43758.5453);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        float t = uTime * 0.45 + vSeed * 10.0;
        float y = vUv.y;
        // two wisps that drift and sway as they rise
        float sway = sin(y * 6.0 - t * 2.0) * 0.12 * y
          + sin(y * 11.0 - t * 3.1 + vSeed * 4.0) * 0.05 * y;
        float d1 = abs(vUv.x - 0.5 - sway);
        float d2 = abs(vUv.x - 0.5 + sway * 0.7 - 0.06 * y);
        float wisp = exp(-d1 * d1 * 260.0) + 0.6 * exp(-d2 * d2 * 320.0);
        float breaks = 0.55 + 0.45 * sin(y * 9.0 - t * 4.0);
        float fade = smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.45, 1.0, y));
        float a = wisp * breaks * fade * 0.16;
        gl_FragColor = vec4(vec3(0.92, 0.9, 0.88) * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return steamMaterial;
}

/** Faint steam rising from a hot drink; place it at the rim of the mug. */
export function Steam() {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const m = ref.current?.material as THREE.ShaderMaterial | undefined;
    if (m) m.uniforms.uTime.value = state.clock.elapsedTime;
  });
  return (
    <Billboard lockX lockZ position={[0, 0.16, 0]}>
      <mesh ref={ref} material={steam()}>
        <planeGeometry args={[0.12, 0.22]} />
      </mesh>
    </Billboard>
  );
}

/* ------------------------------------------------------------------ */
/* Dust in the sunbeam                                                 */
/* ------------------------------------------------------------------ */

let shaftMaterial: THREE.ShaderMaterial | null = null;
function shaft() {
  if (shaftMaterial) return shaftMaterial;
  shaftMaterial = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color("#ffb98a") } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float across = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x);
        float along = smoothstep(1.0, 0.85, vUv.y) * smoothstep(0.0, 0.7, vUv.y);
        float a = across * along * 0.07;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  return shaftMaterial;
}

/** Soft shafts of low sun through the glazing, with dust drifting in them. */
export function SunBeam({ dust }: { dust: boolean }) {
  const mat = shaft();
  const shafts = useMemo(() => {
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, -1, 0),
      SUN_DIR,
    );
    const len = 7;
    return [
      { z: -1.2, y: 3.0, w: 1.3 },
      { z: 1.6, y: 2.7, w: 1.0 },
      { z: 4.4, y: 3.1, w: 1.5 },
    ].map(({ z, y, w }) => {
      const start = new THREE.Vector3(ROOM.minX + 0.05, y, z);
      const mid = start.clone().addScaledVector(SUN_DIR, len / 2);
      return { mid, q, w, len };
    });
  }, []);
  return (
    <group>
      {shafts.map((s, i) => (
        <mesh
          key={i}
          position={s.mid}
          quaternion={s.q}
          material={mat}
          renderOrder={2}
        >
          <planeGeometry args={[s.w, s.len]} />
        </mesh>
      ))}
      {dust && (
        <Sparkles
          count={110}
          position={[ROOM.minX + 2.6, 1.9, 1.4]}
          scale={[4.2, 2.8, 7.5]}
          size={1.1}
          speed={0.12}
          noise={0.6}
          opacity={0.35}
          color="#ffd6b0"
        />
      )}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Wall clock showing the real local time                              */
/* ------------------------------------------------------------------ */

const unitBox = new THREE.BoxGeometry(1, 1, 1);

export function WallClock() {
  const m = materials();
  const hour = useRef<THREE.Group>(null);
  const minute = useRef<THREE.Group>(null);
  const second = useRef<THREE.Group>(null);

  useFrame(() => {
    const now = new Date();
    const s = now.getSeconds() + now.getMilliseconds() / 1000;
    const min = now.getMinutes() + s / 60;
    const h = (now.getHours() % 12) + min / 60;
    if (second.current) second.current.rotation.z = -(s / 60) * Math.PI * 2;
    if (minute.current) minute.current.rotation.z = -(min / 60) * Math.PI * 2;
    if (hour.current) hour.current.rotation.z = -(h / 12) * Math.PI * 2;
  });

  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={m.blackMetal} castShadow>
        <cylinderGeometry args={[0.2, 0.2, 0.035, 48]} />
      </mesh>
      <mesh position={[0, 0, 0.018]} material={m.clockFace}>
        <circleGeometry args={[0.185, 48]} />
      </mesh>
      {/* hour marks: static, merged with the rim */}
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const major = i % 3 === 0;
        return (
          <mesh
            key={i}
            position={[Math.sin(a) * 0.155, Math.cos(a) * 0.155, 0.024]}
            rotation={[0, 0, -a]}
            scale={[major ? 0.008 : 0.004, major ? 0.03 : 0.018, 0.002]}
            material={m.blackMetal}
            geometry={unitBox}
          />
        );
      })}
      <group position={[0, 0, 0.024]}>
        {/* each hand turns as one rigid piece of the merged clock */}
        <group ref={hour} userData={RIGID}>
          <mesh position={[0, 0.045, 0]} material={m.blackMetal}>
            <boxGeometry args={[0.012, 0.1, 0.003]} />
          </mesh>
        </group>
        <group ref={minute} position={[0, 0, 0.003]} userData={RIGID}>
          <mesh position={[0, 0.065, 0]} material={m.blackMetal}>
            <boxGeometry args={[0.008, 0.145, 0.003]} />
          </mesh>
        </group>
        <group ref={second} position={[0, 0, 0.006]} userData={RIGID}>
          <mesh position={[0, 0.05, 0]} material={m.clockHand}>
            <boxGeometry args={[0.003, 0.15, 0.002]} />
          </mesh>
        </group>
        <mesh position={[0, 0, 0.008]} material={m.clockHand}>
          <circleGeometry args={[0.008, 16]} />
        </mesh>
      </group>
    </group>
  );
}
