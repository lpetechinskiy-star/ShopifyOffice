"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import { ROOM } from "@/components/office3d/layout";
import { SCREEN } from "@/components/office3d/environment";

// Area-light uniforms are global shader chunks: register them once on load.
RectAreaLightUniformsLib.init();

/**
 * Architectural lighting: warm linear pendants (area lights), a cool
 * evening key through the windows that casts the shadows, warm shelf and
 * cove fill, and a faint wash from the Command Board. Reflections come from
 * a small baked environment of light panels (no external HDR files).
 */
export function Lighting({ shadows }: { shadows: boolean }) {
  return (
    <>
      <hemisphereLight args={["#9fb2c6", "#3a2c22", 0.55]} />
      {/* linear pendants */}
      {[-1.45, 1.95].map((z) => (
        <rectAreaLight
          key={z}
          position={[0, 3.5, z]}
          rotation={[-Math.PI / 2, 0, 0]}
          width={9.5}
          height={0.25}
          color="#ffe2c4"
          intensity={6}
        />
      ))}
      {/* cool key through the glazing */}
      <directionalLight
        position={[-12, 7.5, 3]}
        intensity={1.8}
        color="#b8cbe0"
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={6}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-camera-near={1}
        shadow-camera-far={30}
      />
      {/* cool dusk spill through the glazing */}
      <rectAreaLight
        position={[ROOM.minX + 0.15, 1.9, 1.5]}
        rotation={[0, -Math.PI / 2, 0]}
        width={12}
        height={3.4}
        color="#7f9dc4"
        intensity={2.4}
      />
      {/* warm fill from the front (implied ceiling downlights behind the camera) */}
      <spotLight
        position={[0, 4.1, 7.5]}
        angle={0.75}
        penumbra={1}
        intensity={20}
        distance={18}
        decay={2}
        color="#fff1e4"
      />
      {/* shelves glow */}
      {[-4.55, 4.55].map((x) => (
        <rectAreaLight
          key={x}
          position={[x, 2.1, ROOM.backZ + 0.5]}
          rotation={[0, 0, 0]}
          width={2.3}
          height={2.6}
          color="#ffbf80"
          intensity={1.4}
        />
      ))}
      {/* Command Board wash */}
      <rectAreaLight
        position={[SCREEN.x, SCREEN.y, SCREEN.z + 0.05]}
        width={SCREEN.w}
        height={SCREEN.h}
        color="#9fd8c0"
        intensity={1.1}
      />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#141210"]} />
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#ffd2a3"
          position={[0, 3.5, -1.45]}
          rotation-x={Math.PI / 2}
          scale={[9.5, 0.3, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#ffd2a3"
          position={[0, 3.5, 1.95]}
          rotation-x={Math.PI / 2}
          scale={[9.5, 0.3, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.4}
          color="#a9c3dc"
          position={[-8, 2, 2]}
          rotation-y={Math.PI / 2}
          scale={[16, 4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.8}
          color="#ffcf9e"
          position={[0, 2, -5]}
          scale={[12, 3, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.6}
          color="#ffe2c4"
          position={[0, 2, 12]}
          rotation-y={Math.PI}
          scale={[12, 3, 1]}
        />
      </Environment>
    </>
  );
}
