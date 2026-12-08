import { connection } from "next/server";
import { db } from "@/lib/db";
import { jsonError } from "@/lib/errors";
import { getSystemHealth } from "@/lib/system/health";

/** GET /api/system/status — live health of SQLite, Ollama, worker and browser. */
export async function GET() {
  await connection();
  try {
    const health = await getSystemHealth();
    const dbOk = health.components.find((c) => c.id === "database")?.state === "ok";
    const pendingApprovals = dbOk
      ? await db.approval.count({ where: { status: "pending" } }).catch(() => null)
      : null;
    return Response.json({ ...health, pendingApprovals }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return jsonError(err);
  }
}
