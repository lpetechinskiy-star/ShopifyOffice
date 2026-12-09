#!/usr/bin/env node
// Runs the Next.js app and the background worker together.
//   node scripts/dev.mjs          → next dev + worker
//   node scripts/dev.mjs start    → next start + worker (after `npm run build`)
import { spawn } from "node:child_process";

const mode = process.argv[2] === "start" ? "start" : "dev";
const isWindows = process.platform === "win32";
const children = [];
let exiting = false;

function run(name, cmd, args) {
  // Own process group on macOS/Linux: npx does not forward signals to its
  // child, so stop() signals the whole group instead of just the wrapper.
  const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], env: process.env, shell: isWindows, detached: !isWindows });
  const prefix = (line) => `[${name}] ${line}`;
  for (const stream of [child.stdout, child.stderr]) {
    let buf = "";
    stream.on("data", (chunk) => {
      buf += chunk.toString();
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const l of lines) (stream === child.stderr ? process.stderr : process.stdout).write(prefix(l) + "\n");
    });
  }
  child.on("exit", (code, signal) => {
    console.log(prefix(`exited (${signal ?? code})`));
    if (!exiting) stop(code ?? 1);
  });
  children.push(child);
}

function terminate(child) {
  try {
    if (!isWindows && child.pid) process.kill(-child.pid, "SIGTERM");
    else child.kill("SIGTERM");
  } catch {
    // Already gone.
  }
}

function stop(code = 0) {
  if (exiting) return;
  exiting = true;
  for (const c of children) if (c.exitCode === null) terminate(c);
  setTimeout(() => process.exit(code), 16_000).unref();
  Promise.all(children.map((c) => (c.exitCode !== null ? null : new Promise((r) => c.on("exit", r))))).then(() => process.exit(code));
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

run("web", "npx", ["next", mode]);
run("worker", "npx", ["tsx", "src/worker/index.ts"]);
