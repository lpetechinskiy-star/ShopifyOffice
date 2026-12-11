"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";

/**
 * The city seen through the glazing: Downtown Dubai at blue hour, a real
 * photograph ("Burj Khalifa skyline in Dubai" by Ahmed Aldaie, Unsplash
 * License), re-projected onto a cylinder so its verticals stay straight
 * (`scripts/bake-city-view.mjs`). It hangs ~30 m out, so the window frame
 * and the city shift against each other as the camera moves: real parallax.
 * The Burj Khalifa stands whole, right of the middle of the glass, the horizon lies
 * low, level with the seated people's heads in the overview, as from an
 * office high up. Only the windows that are really lit in the photo
 * twinkle: a brightness mask baked from it.
 */
export const CITY_PHOTO = "/office/dubai.jpg";
/** Half the pixels (and a quarter of the memory) for the low tier. */
export const CITY_PHOTO_LOW = "/office/dubai-2k.jpg";
const CITY_LIGHTS = "/office/dubai-lights.webp";

/** Photo geometry, fixed by the bake (printed by the bake script). */
const PHOTO = {
  /** Horizontal coverage of the image, degrees of panorama. */
  span: 33.869,
  /** tan(top elevation) and tan(bottom elevation) of the image. */
  tanTop: 0.29,
  tanBottom: -0.19,
};

const RADIUS = 32;
/** Height of the photographed horizon on the cylinder (m): low, high floor. */
const HORIZON_Y = -3.0;
/** The tower faces this way: angle from −z towards −x, degrees. */
const CENTRE_ANGLE = 45;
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
  uniform sampler2D uLights;
  uniform float uTime;
  uniform float uGain;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    // the cylinder is seen from inside, so the image runs right-to-left
    vec2 uv = vec2(1.0 - vUv.x, vUv.y);
    vec3 col = texture2D(uMap, uv).rgb;

    // lit windows (mask baked from the photo): most breathe gently, a few
    // flick off and back now and then, like offices and flats at dusk
    float lit = texture2D(uLights, uv).r;
    vec2 cell = floor(uv * vec2(900.0, 890.0));
    float h = hash(cell);
    float breathe = 0.9 + 0.1 * sin(uTime * (0.3 + h * 0.8) + h * 6.2831);
    float blink = step(0.93, h)
      * smoothstep(0.96, 1.0, sin(uTime * (0.05 + h * 0.07) + h * 40.0));
    col *= 1.0 + lit * (0.18 + (breathe - 1.0) - blink * 0.85);

    // the scene's AgX grade flattens colour: give the blue hour back a little
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = max(mix(vec3(l), col, 1.15), 0.0);

    gl_FragColor = vec4(col * uGain, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function CityView({ low = false }: { low?: boolean }) {
  const [map, lights] = useTexture(
    [low ? CITY_PHOTO_LOW : CITY_PHOTO, CITY_LIGHTS],
    ([photo, mask]) => {
      photo.colorSpace = THREE.SRGBColorSpace;
      photo.anisotropy = 16;
      mask.colorSpace = THREE.NoColorSpace;
    },
  );
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: map },
        uLights: { value: lights },
        uTime: { value: 0 },
        uGain: { value: 1.1 },
      },
      vertexShader: vertex,
      fragmentShader: fragment,
      side: THREE.BackSide,
      depthWrite: false,
      toneMapped: true,
      fog: false,
    });
  }, [map, lights]);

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

  const centreY = HORIZON_Y + (RADIUS * (PHOTO.tanTop + PHOTO.tanBottom)) / 2;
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
