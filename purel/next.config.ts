import path from "node:path";
import type { NextConfig } from "next";

/**
 * PUREL lives inside the ShopifyOffice repository and borrows its
 * node_modules (resolved upwards), so Turbopack's root is the parent folder.
 */
/**
 * PUREL_STATIC=1 builds a plain static copy (out/) with relative asset paths,
 * used for the shareable preview. Images are served unoptimised there.
 */
const isStatic = process.env.PUREL_STATIC === "1";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  ...(isStatic ? { output: "export" as const, assetPrefix: "/__purel_base__", env: { NEXT_PUBLIC_PUREL_STATIC: "1" } } : {}),
  images: {
    qualities: [70, 80, 90],
    formats: ["image/avif", "image/webp"],
    unoptimized: isStatic,
  },
  turbopack: {
    root: path.resolve(process.cwd(), ".."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
