import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/** Creates a fresh SQLite file with all migrations applied for integration tests. */
export default function setup() {
  const dir = path.join(process.cwd(), "data", "test");
  fs.mkdirSync(dir, { recursive: true });
  // Only this suite's own files: other test databases in data/test stay untouched.
  for (const f of fs.readdirSync(dir)) if (f.startsWith("vitest")) fs.rmSync(path.join(dir, f), { force: true, recursive: true });
  execSync("npx prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: "file:./data/test/vitest.db" },
    stdio: "pipe",
  });
}
