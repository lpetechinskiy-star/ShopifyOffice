"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";

/**
 * The city seen through the glazing: a real photograph (Poly Haven
 * "Joburg Central Sunset", CC0), pre-projected onto a cylinder so its
 * verticals stay straight. It hangs ~30 m out, so the window frame and the
 * city shift against each other as the camera moves: real parallax, no
 * tricks. Glints in the facades below the horizon shimmer slowly.
 */
export const CITY_PHOTO = "/office/city-sunset.jpg";

/** Photo geometry, fixed by `public/office/city-sunset.jpg` itself. */
const PHOTO = {
  /** Horizontal coverage of the image, degrees of panorama. */
  span: 157.5,
  /** tan(top elevation) and tan(bottom elevation) of the image. */
  tanTop: Math.tan(THREE.MathUtils.degToRad(38)),
  tanBottom: Math.tan(THREE.MathUtils.degToRad(-32)),
  /** Horizon, as a fraction of the image height from the top. */
  horizon: 0.5556,
};

const RADIUS = 32;
/** Where the photographed horizon sits in the room (m): a little below eye level. */
const HORIZON_Y = 1.0;
/** Middle of the frame faces this way: angle from −z towards −x, degrees. */
const CENTRE_ANGLE = 53.75;
const CENTRE = new THREE.Vector3(0, 0, 3.5);

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform float uGain;
  uniform float uHorizon;
  uniform vec2 uTexel;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    // the cylinder is seen from inside, so the image runs right-to-left
    vec2 uv = vec2(1.0 - vUv.x, vUv.y);
    vec3 col = texture2D(uMap, uv).rgb;

    // slow shimmer on the bright specks in the facades (below the horizon)
    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    vec3 around = texture2D(uMap, uv + vec2(uTexel.x * 6.0, 0.0)).rgb
      + texture2D(uMap, uv - vec2(uTexel.x * 6.0, 0.0)).rgb;
    float local = dot(around * 0.5, vec3(0.2126, 0.7152, 0.0722));
    float speck = smoothstep(0.04, 0.12, lum - local)
      * step(vUv.y, 1.0 - uHorizon - 0.01);
    vec2 cell = floor(uv / (uTexel * 5.0));
    float h = hash(cell);
    float twinkle = 0.5 + 0.5 * sin(uTime * (0.35 + h * 0.6) + h * 6.2831);
    col *= 1.0 + speck * (twinkle * 0.9 - 0.25);

    // the scene's AgX grade flattens colour: give the sunset back a little
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = max(mix(vec3(l), col, 1.3), 0.0);
    col *= mix(vec3(1.0), vec3(1.08, 1.0, 0.92), smoothstep(0.3, 0.6, vUv.y));

    gl_FragColor = vec4(col * uGain, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function CityView() {
  const map = useTexture(CITY_PHOTO, (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
  });
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(() => {
    const img = map.image as { width: number; height: number };
    return new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: map },
        uTime: { value: 0 },
        uGain: { value: 1.1 },
        uHorizon: { value: PHOTO.horizon },
        uTexel: { value: new THREE.Vector2(1 / img.width, 1 / img.height) },
      },
      vertexShader: vertex,
      fragmentShader: fragment,
      side: THREE.BackSide,
      depthWrite: false,
      toneMapped: true,
      fog: false,
    });
  }, [map]);

  const geometry = useMemo(() => {
    const span = THREE.MathUtils.degToRad(PHOTO.span);
    const height = RADIUS * (PHOTO.tanTop - PHOTO.tanBottom);
    // three's cylinder angle θ points at (sin θ, cos θ); our angle α from −z
    // towards −x is θ = α + π
    const start = THREE.MathUtils.degToRad(CENTRE_ANGLE) - span / 2 + Math.PI;
    return new THREE.CylinderGeometry(
      RADIUS,
      RADIUS,
      height,
      96,
      1,
      true,
      start,
      span,
    );
  }, []);

  useFrame((state) => {
    const m = mesh.current?.material as THREE.ShaderMaterial | undefined;
    if (m) m.uniforms.uTime.value = state.clock.elapsedTime;
  });

  const centreY =
    HORIZON_Y + (RADIUS * (PHOTO.tanTop + PHOTO.tanBottom)) / 2;
  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      material={material}
      position={[CENTRE.x, centreY, CENTRE.z]}
      renderOrder={-1}
    />
  );
}
