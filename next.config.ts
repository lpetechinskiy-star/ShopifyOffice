import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // CSV imports are limited to 1 MB in the action itself; leave headroom for multipart overhead.
    serverActions: {
      bodySizeLimit: "2mb",
      // In GitHub Codespaces the browser is on <codespace>-3000.app.github.dev
      // while the forwarder reports localhost; trust only this codespace's URL.
      ...(process.env.CODESPACE_NAME && {
        allowedOrigins: [
          `${process.env.CODESPACE_NAME}-3000.${process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN ?? "app.github.dev"}`,
        ],
      }),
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
