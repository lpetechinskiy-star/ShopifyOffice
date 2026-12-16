import path from "node:path";
import type { NextConfig } from "next";

/**
 * PUREL lives inside the ShopifyOffice repository and borrows its
 * node_modules (resolved upwards), so Turbopack's root is the parent folder.
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    qualities: [70, 80, 90],
    formats: ["image/avif", "image/webp"],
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
