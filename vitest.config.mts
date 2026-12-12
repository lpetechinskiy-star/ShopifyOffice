import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // Next.js-only modules: replaced with tiny test doubles.
      "server-only": path.resolve(import.meta.dirname, "tests/mocks/empty.ts"),
      "next/server": path.resolve(import.meta.dirname, "tests/mocks/next-server.ts"),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    environment: "node",
    globalSetup: ["tests/integration/global-setup.ts"],
    env: { DATABASE_URL: "file:./data/test/vitest.db", IMAGES_DIR: "data/test/vitest-images" },
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
