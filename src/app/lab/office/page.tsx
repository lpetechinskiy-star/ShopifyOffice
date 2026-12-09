import { notFound } from "next/navigation";
import { LabScene } from "@/app/lab/office/lab-scene";

/**
 * Development-only harness for the 3D office: bare scene, custom camera
 * (?cam=x,y,z,tx,ty,tz,fov), idle or demo states. Used by
 * scripts/render-office-assets.mjs to render the poster and portraits.
 */
export default function LabOfficePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <LabScene />;
}
