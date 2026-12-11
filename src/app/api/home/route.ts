import { connection } from "next/server";
import { getHomeSnapshot } from "@/lib/data/home";
import { jsonError } from "@/lib/errors";

/** GET /api/home — the home page's figures, counted from SQLite. */
export async function GET() {
  await connection();
  try {
    return Response.json(await getHomeSnapshot(), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return jsonError(err);
  }
}
