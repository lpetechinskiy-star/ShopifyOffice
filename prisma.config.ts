import { defineConfig } from "prisma/config";

// The SQLite file lives in ./data (git-ignored). Override with DATABASE_URL.
// Relative "file:" paths are resolved from the project root.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL ?? "file:./data/command-center.db",
  },
});
