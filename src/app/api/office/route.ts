import { connection } from "next/server";
import { getOfficeSnapshot } from "@/lib/data/office";
import { jsonError } from "@/lib/errors";

/** GET /api/office — real-time snapshot for the AI Office and its wall screen. */
export async function GET() {
  await connection();
  try {
    return Response.json(await getOfficeSnapshot(), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return jsonError(err);
  }
}
