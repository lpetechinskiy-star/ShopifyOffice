"use client";

import { memo, Suspense, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { Environment, Lightformer } from "@react-three/drei";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import { ROOM, SCREEN } from "@/components/office3d/layout";
import { SUN_POSITION } from "@/components/office3d/atmosphere";
import {
  PEOPLE_SHADOW_LAYER,
  STATIC_SHADOW_LAYER,
} from "@/components/office3d/static-merge";

// Area-light uniforms are global shader chunks: register them once on load.
RectAreaLightUniformsLib.init();

/**
 * Architectural lighting at blue hour over Dubai, matched to the photo in the
 * window: the last low peach light through the glazing casts the long soft
 * shadows, the teal dusk sky fills from the window side, the pendants,
 * downlights and shelf glow hold the room warm (their visible pools are
 * decals, see fixtures.tsx), and the Command Board adds a faint cool wash.
 * Reflections come from a small baked environment of light panels; the
 * window panel carries the sky's teal, so the glass and the floor pick it up.
 */
const SUN_INTENSITY = 3.4;
const SUN_COLOR = "#f9a77c";
/** How much of the sunlight a person blocks (the rest is sky and bounce). */
const PEOPLE_SHADOW = SUN_INTENSITY * 0.7;

export const Lighting = memo(function Lighting({
  shadows,
  onLights,
}: {
  shadows: boolean;
  /** The sun (baked map) and the people's shadow light, once mounted. */
  onLights?: (
    sun: THREE.DirectionalLight,
    people: THREE.DirectionalLight | null,
  ) => void;
}) {
  const sun = useRef<THREE.DirectionalLight>(null);
  const people = useRef<THREE.DirectionalLight>(null);
  useLayoutEffect(() => {
    const s = sun.current;
    if (!s) return;
    // casters: each light's shadow camera sees one layer only
    s.shadow.camera.layers.set(STATIC_SHADOW_LAYER);
    people.current?.shadow.camera.layers.set(PEOPLE_SHADOW_LAYER);
    onLights?.(s, people.current);
  }, [onLights, shadows]);
  return (
    <>
      <hemisphereLight args={["#aab7c2", "#6a5646", 0.68]} />
      {/* what the pendants and downlights over the two rows add up to */}
      {[-1.45, 1.95].map((z) => (
        <rectAreaLight
          key={z}
          position={[0, 3.5, z]}
          rotation={[-Math.PI / 2, 0, 0]}
          width={9.5}
          height={0.25}
          color="#ffe2c4"
          intensity={6.6}
        />
      ))}
      {/* last low light through the glazing, the peach of the lit facades.
          It casts the room's long soft shadows: only static geometry casts
          into its map (a layer), so the map is drawn once and then reused
          (baked) until the room changes — see ShadowBake in scene.tsx */}
      <directionalLight
        ref={sun}
        position={SUN_POSITION}
        intensity={SUN_INTENSITY}
        color={SUN_COLOR}
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={8}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-camera-near={1}
        shadow-camera-far={30}
        shadow-autoUpdate={false}
      />
      {/* The people's shadows, live: the same sunlight split off as a light
          whose map holds only the people (1024², fitted to the desks), and
          the same light with negative intensity and no shadow. Where nothing
          blocks it the pair cancels out; where a person does, the second
          one takes that much sunlight away. */}
      {shadows && (
        <>
          <directionalLight
            ref={people}
            position={SUN_POSITION}
            intensity={PEOPLE_SHADOW}
            color={SUN_COLOR}
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0006}
            shadow-normalBias={0.02}
            shadow-radius={5}
            shadow-camera-left={-6.5}
            shadow-camera-right={6.5}
            shadow-camera-top={4.5}
            shadow-camera-bottom={-4.5}
            shadow-camera-near={1}
            shadow-camera-far={30}
          />
          <directionalLight
            position={SUN_POSITION}
            intensity={-PEOPLE_SHADOW}
            color={SUN_COLOR}
          />
        </>
      )}
      {/* blue-hour sky through the glazing, the teal of the photo */}
      <rectAreaLight
        position={[ROOM.minX + 0.15, 1.9, 1.5]}
        rotation={[0, -Math.PI / 2, 0]}
        width={12}
        height={3.4}
        color="#97b9c2"
        intensity={2.6}
      />
      {/* warm fill from the front (implied ceiling downlights behind the camera) */}
      <spotLight
        position={[0, 4.1, 7.5]}
        angle={0.75}
        penumbra={1}
        intensity={26}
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
          intensity={1.8}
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
      <PanelEnvironment />
    </>
  );
});

/** Interior HDRI (Poly Haven, CC0), pre-dimmed and clipped: reflections only. */
const ENV_HDR = "/office/env/interior-512.hdr";

/**
 * The baked reflection environment: the room's light panels over a dim
 * interior HDRI, so metal, glass and gloss pick up a real room's detail.
 * Its own component without props: drei captures it again whenever its
 * children change identity, which a parent re-render would do (a cube
 * capture and a PMREM blur, ~250 draw calls). Until the HDRI has loaded the
 * panels alone stand in (same resolution, so no shader recompiles).
 */
const PanelEnvironment = memo(function PanelEnvironment() {
  return (
    <Suspense fallback={<Panels />}>
      <Panels files={ENV_HDR} />
    </Suspense>
  );
});

function Panels({ files }: { files?: string }) {
  return (
    <Environment resolution={256} frames={1} files={files}>
      {!files && <color attach="background" args={["#141210"]} />}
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
        intensity={1.5}
        color="#a3c1c8"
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
  );
}
