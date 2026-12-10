"use client";

import { useMemo } from "react";
import * as THREE from "three";
import type { AgentId } from "@/lib/agents/registry";
import { DESK, SEAT, type StationLayout } from "@/components/office3d/layout";
import {
  Calculator,
  Chair,
  Desk,
  Laptop,
  Magnifier,
  Monitor,
  Mug,
  Notebook,
  Parcels,
  RingLight,
  SampleBoxes,
  ShoppingBag,
} from "@/components/office3d/furniture";
import { Succulent } from "@/components/office3d/plants";
import { DeskLamp, Steam } from "@/components/office3d/atmosphere";

/** Role-specific objects on each desk (local desk space, y = desk top). */
function RoleProps({
  id,
  active,
  monitorMaterial,
}: {
  id: AgentId;
  active: boolean;
  monitorMaterial: THREE.Material;
}) {
  switch (id) {
    case "product-hunter":
      return (
        <>
          <group position={[0.5, 0, 0.05]}>
            <SampleBoxes />
          </group>
          <group position={[-0.5, 0, 0.02]}>
            <Magnifier />
          </group>
        </>
      );
    case "market-analyst":
      return (
        <group position={[0.6, 0, -0.08]} rotation={[0, -0.95, 0]}>
          <Monitor screenMaterial={monitorMaterial} />
        </group>
      );
    case "supplier-manager":
      return (
        <group position={[0.58, 0, 0.02]} rotation={[0, -0.25, 0]}>
          <Parcels />
        </group>
      );
    case "ad-strategist":
      return (
        <group position={[0.6, 0, -0.05]} rotation={[0, -0.6, 0]}>
          <RingLight active={active} />
        </group>
      );
    case "profit-analyst":
      return (
        <group position={[0.5, 0, -0.02]} rotation={[0, -0.2, 0]}>
          <Calculator />
        </group>
      );
    case "store-manager":
      return (
        <group position={[0.6, 0, 0.04]} rotation={[0, -0.35, 0]}>
          <ShoppingBag />
        </group>
      );
  }
}

export interface StationMaterials {
  screen: THREE.MeshBasicMaterial;
  mark: THREE.MeshBasicMaterial;
  monitor: THREE.MeshBasicMaterial;
}

export function useStationMaterials(): StationMaterials {
  return useMemo(
    () => ({
      screen: new THREE.MeshBasicMaterial({
        color: "#1b2a2a",
        toneMapped: false,
      }),
      mark: new THREE.MeshBasicMaterial({
        color: "#3a3d40",
        toneMapped: false,
      }),
      monitor: new THREE.MeshBasicMaterial({
        color: "#16201f",
        toneMapped: false,
      }),
    }),
    [],
  );
}

export function Station({
  layout,
  mats,
  active,
  chairColor,
  children,
}: {
  layout: StationLayout;
  mats: StationMaterials;
  active: boolean;
  chairColor: string;
  children?: React.ReactNode;
}) {
  return (
    <group position={[layout.x, 0, layout.z]} rotation={[0, layout.rotY, 0]}>
      <Desk />
      <group position={[0, 0, SEAT.z]}>
        <Chair color={chairColor} />
      </group>
      <group position={[0, DESK.height, -0.1]}>
        <Laptop screenMaterial={mats.screen} markMaterial={mats.mark} />
        <group position={[-0.5, 0, 0.12]} rotation={[0, 0.3, 0]}>
          <Notebook />
        </group>
        <group position={[-0.42, 0, -0.2]}>
          <Mug />
          <Steam />
        </group>
        <group position={[-0.8, 0, -0.26]}>
          <DeskLamp />
        </group>
        <group position={[-0.32, 0, 0.27]}>
          <Succulent seed={layout.x * 10 + layout.z} />
        </group>
        <RoleProps
          id={layout.id}
          active={active}
          monitorMaterial={mats.monitor}
        />
      </group>
      {children}
    </group>
  );
}
