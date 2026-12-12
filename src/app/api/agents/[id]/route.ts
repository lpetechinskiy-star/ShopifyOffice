import { connection } from "next/server";
import { isAgentId } from "@/lib/agents/registry";
import { getAgentDetail } from "@/lib/data/agents";
import { jsonError } from "@/lib/errors";
import { db } from "@/lib/db";
import { FIRST_IMAGE, thumbOf } from "@/lib/data/images";

/** GET /api/agents/:id — latest results of one agent, for the office side panel. */
export async function GET(_req: Request, ctx: RouteContext<"/api/agents/[id]">) {
  await connection();
  try {
    const { id } = await ctx.params;
    if (!isAgentId(id)) {
      return Response.json({ error: { code: "NOT_FOUND", message: "Такого сотрудника нет" } }, { status: 404 });
    }
    const [detail, found] = await Promise.all([
      getAgentDetail(id),
      // the latest products this agent found, with their previews
      db.product.findMany({
        where: { task: { agentId: id } },
        orderBy: { researchedAt: "desc" },
        take: 6,
        select: { id: true, name: true, images: FIRST_IMAGE },
      }),
    ]);
    return Response.json(
      {
        results: detail.results.slice(0, 5),
        stats: detail.stats,
        products: found.map((p) => ({ id: p.id, name: p.name, thumb: thumbOf(p.images) })),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return jsonError(err);
  }
}
