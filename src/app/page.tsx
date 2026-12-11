import { Suspense } from "react";
import { connection } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getHomeSnapshot } from "@/lib/data/home";
import type { HomeSnapshot } from "@/lib/data/home-types";
import { HomeLive, HomeSkeleton } from "@/components/overview/home";

/** Server-renders the first figures, then the client keeps them live. */
async function HomeSection() {
  await connection();
  let initial: HomeSnapshot | null = null;
  try {
    initial = await getHomeSnapshot();
  } catch (err) {
    unstable_rethrow(err);
    // the client asks /api/home again and shows the error with a fix hint
    console.error("[home] initial snapshot failed", err);
  }
  return <HomeLive initial={initial} />;
}

export default function OverviewPage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeSection />
    </Suspense>
  );
}
