import "server-only";
import fs from "node:fs";
import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";
import { getDatabaseFilePath } from "@/lib/env";

/**
 * Single Prisma client per process. In development Next.js hot-reloads
 * modules, so the instance is kept on globalThis to avoid leaking SQLite
 * connections.
 */
const globalForDb = globalThis as unknown as {
  __prisma?: PrismaClient;
  __prismaReady?: Promise<void>;
};

function createClient(): PrismaClient {
  const file = getDatabaseFilePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const adapter = new PrismaBetterSqlite3({
    url: `file:${file}`,
    // Wait up to 5s when the worker holds a write lock instead of failing.
    timeout: 5000,
  });
  return new PrismaClient({ adapter });
}

export const db: PrismaClient = globalForDb.__prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForDb.__prisma = db;

/**
 * One-time connection setup: WAL mode lets the UI read while the worker
 * writes. Safe to call many times.
 */
export function ensureDbReady(): Promise<void> {
  globalForDb.__prismaReady ??= (async () => {
    await db.$queryRawUnsafe("PRAGMA journal_mode = WAL;");
    await db.$queryRawUnsafe("PRAGMA foreign_keys = ON;");
  })().catch((err: unknown) => {
    globalForDb.__prismaReady = undefined;
    throw err;
  });
  return globalForDb.__prismaReady;
}
