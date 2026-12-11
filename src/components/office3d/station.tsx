"use client";

import { useMemo } from "react";
import * as THREE from "three";
import type { AgentId } from "@/lib/agents/registry";
import {
  DESK,
  LAPTOP_Z,
  SEAT,
  type StationLayout,
} from "@/components/office3d/layout";
import {
  Calculator,
  Chair,
  Desk,
  Laptop,
  Magnifier,
  Monitor,
  Notebook,
  Parcels,
  Phone,
  ProductPrints,
  Receipts,
  Reports,
  RingLight,
  SampleBoxes,
  ShoppingBag,
  StickyNotes,
} from "@/components/office3d/furniture";
import { DeskLamp } from "@/components/office3d/atmosphere";
import { createScreen, type ScreenCanvas } from "@/components/office3d/screens";
import { LIVE, RIGID } from "@/components/office3d/static-merge";
import { ContactBlob } from "@/components/office3d/contact";

/**
 * Personal things on each desk, by role (local desk space, y = desk top,
 * the agent sits towards −z). Mira hunts products, Theo reads the market,
 * Kai handles suppliers, Luna runs ads, Felix counts profit, Nora runs the
 * store.
 */
function RoleProps({ id, active }: { id: AgentId; active: boolean }) {
  switch (id) {
    case "product-hunter":
      return (
        <>
          <group position={[0.36, 0, 0.24]} rotation={[0, -0.3, 0]}>
            <ProductPrints />
          </group>
          <group position={[0.12, 0, 0.3]}>
            <Magnifier />
          </group>
        </>
      );
    case "market-analyst":
      return (
        <group position={[0.36, 0, 0.22]} rotation={[0, -0.25, 0]}>
          <Reports />
        </group>
      );
    case "supplier-manager":
      return (
        <>
          <group position={[0.4, 0, 0.26]} rotation={[0, -0.25, 0]}>
            <SampleBoxes />
          </group>
          <group position={[-0.78, 0, 0.3]} rotation={[0, 0.3, 0]}>
            <Parcels />
          </group>
        </>
      );
    case "ad-strategist":
      return (
        <>
          {/* back-left corner, turned to her: from the room camera it sits
              beside her face instead of in front of it */}
          <group position={[-0.42, 0, -0.3]} rotation={[0, 0.6, 0]}>
            <RingLight active={active} />
          </group>
          <group position={[-0.5, 0.015, 0.12]} rotation={[0, 0.3, 0]}>
            <StickyNotes count={3} />
          </group>
          <group position={[0.06, 0, 0.3]} rotation={[0, 0.2, 0]}>
            <StickyNotes count={2} />
          </group>
        </>
      );
    case "profit-analyst":
      return (
        <>
          <group position={[0.3, 0, 0.24]} rotation={[0, -0.2, 0]}>
            <Calculator />
          </group>
          <group position={[0.44, 0, 0.22]} rotation={[0, -0.1, 0]}>
            <Receipts />
          </group>
        </>
      );
    case "store-manager":
      return (
        <>
          <group position={[0.42, 0, 0.26]} rotation={[0, -0.35, 0]}>
            <ShoppingBag />
          </group>
          <group position={[0.14, 0, 0.3]} rotation={[0, 0.25, 0]}>
            <Phone lit={active} />
          </group>
        </>
      );
  }
}

export interface StationMaterials {
  screen: THREE.MeshBasicMaterial;
  mark: THREE.MeshBasicMaterial;
  monitor: THREE.MeshBasicMaterial;
  /** Canvas behind the monitor's picture (null outside the browser). */
  display: ScreenCanvas | null;
}

/**
 * Screen glass: a faint diagonal reflection and a slightly darker rim over
 * whatever the screen shows, so a display reads as glass, not a sticker.
 * Painted in the screen's own shader: no extra mesh, no extra draw call.
 */
function glassy<T extends THREE.MeshBasicMaterial>(mat: T): T {
  mat.defines = { ...mat.defines, USE_UV: "" };
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `{
        float band = 1.0 - abs(vUv.x * 0.62 + vUv.y - 1.02) * 2.6;
        float sheen = smoothstep(0.0, 1.0, band) * 0.045 + vUv.y * 0.018;
        vec2 e = min(vUv, 1.0 - vUv);
        float rim = smoothstep(0.0, 0.035, min(e.x, e.y * 1.6));
        outgoingLight = outgoingLight * mix(0.8, 1.0, rim) + vec3(0.92, 0.96, 1.0) * sheen;
      }
      #include <opaque_fragment>`,
    );
  };
  mat.customProgramCacheKey = () => "screen-glass";
  return mat;
}

export function useStationMaterials(): StationMaterials {
  return useMemo(() => {
    const display = createScreen();
    return {
      // live: recoloured with the agent's state (see paintScreens)
      screen: glassy(
        new THREE.MeshBasicMaterial({
          color: "#1b2a2a",
          toneMapped: false,
          userData: LIVE,
        }),
      ),
      mark: new THREE.MeshBasicMaterial({
        color: "#3a3d40",
        toneMapped: false,
        userData: LIVE,
      }),
      monitor: glassy(
        new THREE.MeshBasicMaterial({
          color: "#ffffff",
          map: display?.texture ?? null,
          toneMapped: false,
          userData: LIVE,
        }),
      ),
      display,
    };
  }, []);
}

export function Station({
  layout,
  mats,
  active,
  chairColor,
  seatRef,
  seated,
}: {
  layout: StationLayout;
  mats: StationMaterials;
  active: boolean;
  chairColor: string;
  /** The chair swivels with the agent during idle moments. */
  seatRef?: React.Ref<THREE.Group>;
  /** The agent, placed in chair space so it turns with the chair. */
  seated?: React.ReactNode;
}) {
  return (
    <group position={[layout.x, 0, layout.z]} rotation={[0, layout.rotY, 0]}>
      <Desk />
      {/* grounds the chair base (round, so it need not turn with the seat) */}
      <ContactBlob width={0.66} position={[0, 0, SEAT.z]} />
      {/* the chair swivels with its person: one rigid piece */}
      <group position={[0, 0, SEAT.z]} ref={seatRef} userData={RIGID}>
        <Chair color={chairColor} />
        {seated}
      </group>
      <group position={[0, DESK.height, -0.1]}>
        <group position={[0, 0, LAPTOP_Z + 0.1]}>
          <Laptop screenMaterial={mats.screen} markMaterial={mats.mark} />
        </group>
        <group position={[-0.5, 0, 0.12]} rotation={[0, 0.3, 0]}>
          <Notebook />
        </group>
        <group position={[-0.8, 0, -0.26]}>
          <DeskLamp />
        </group>
        {/* the desk succulent is drawn with every other one, instanced (Room) */}
        {/* a second screen turned towards the room, with the agent's work on it */}
        <group position={[0.62, 0, -0.1]} rotation={[0, -0.95, 0]}>
          <Monitor screenMaterial={mats.monitor} />
        </group>
        <RoleProps id={layout.id} active={active} />
      </group>
    </group>
  );
}
