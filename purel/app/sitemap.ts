export const dynamic = "force-static";

import type { MetadataRoute } from "next";

import { infoPages } from "@/data/policies";
import { site } from "@/data/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${site.url}/`, changeFrequency: "weekly", priority: 1 },
    ...infoPages.map((p) => ({ url: `${site.url}/info/${p.slug}`, changeFrequency: "monthly" as const, priority: 0.4 })),
  ];
}
