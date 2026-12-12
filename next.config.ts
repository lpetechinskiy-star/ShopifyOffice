import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // CSV imports are limited to 1 MB in the action itself; leave headroom for multipart overhead.
    serverActions: {
      bodySizeLimit: "2mb",
      // Origins trusted when they differ from the forwarded host. In GitHub
      // Codespaces the forwarder sends x-forwarded-host <codespace>-3000.app.github.dev
      // while the browser's Origin can read localhost:3000 (and vice versa).
      allowedOrigins: [
        "localhost:3000",
        "127.0.0.1:3000",
        "*.app.github.dev",
        ...(process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN
          ? [`*.${process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}`]
          : []),
      ],
    },
  },
  // Native SQLite driver must stay a runtime dependency, not bundled.
  serverExternalPackages: ["better-sqlite3", "@prisma/adapter-better-sqlite3"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
