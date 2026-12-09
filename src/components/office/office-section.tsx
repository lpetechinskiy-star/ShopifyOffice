import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getOfficeSnapshot } from "@/lib/data/office";
import { OfficeLive } from "@/components/office/office-live";
import { OverviewLive } from "@/components/overview/overview-live";

/** Server-renders the first office snapshot, then the client keeps it live. */
export async function OfficeSection({
  variant = "office",
}: {
  variant?: "office" | "overview";
}) {
  await connection();
  let initial = null;
  try {
    initial = await getOfficeSnapshot();
  } catch (err) {
    unstable_rethrow(err);
    // The client component will request /api/office and show the error with a fix hint.
    console.error("[office] initial snapshot failed", err);
  }
  return variant === "overview" ? (
    <OverviewLive initial={initial} />
  ) : (
    <OfficeLive initial={initial} />
  );
}
