import { connection } from "next/server";
import { isAgentId } from "@/lib/agents/registry";
import { getAgentDetail } from "@/lib/data/agents";
import { jsonError } from "@/lib/errors";

/** GET /api/agents/:id — latest results of one agent, for the office side panel. */
export async function GET(_req: Request, ctx: RouteContext<"/api/agents/[id]">) {
  await connection();
  try {
    const { id } = await ctx.params;
    if (!isAgentId(id)) {
      return Response.json({ error: { code: "NOT_FOUND", message: "Такого сотрудника нет" } }, { status: 404 });
    }
    const detail = await getAgentDetail(id);
    return Response.json(
      { results: detail.results.slice(0, 5), stats: detail.stats },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return jsonError(err);
  }
}
