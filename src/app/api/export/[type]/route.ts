import { connection } from "next/server";
import { jsonError } from "@/lib/errors";
import { EXPORT_TYPES, exportRows, rowsToCsv, type ExportType } from "@/server/export";

/** GET /api/export/:type?format=csv|json[&kind=market|profit|store|workflow] */
export async function GET(req: Request, ctx: RouteContext<"/api/export/[type]">) {
  await connection();
  try {
    const { type } = await ctx.params;
    if (!(EXPORT_TYPES as readonly string[]).includes(type)) {
      return Response.json({ error: { code: "NOT_FOUND", message: `Неизвестный тип экспорта: ${type}` } }, { status: 404 });
    }
    const url = new URL(req.url);
    const format = url.searchParams.get("format") === "json" ? "json" : "csv";
    const kind = url.searchParams.get("kind") ?? undefined;
    const rows = await exportRows(type as ExportType, { kind });
    const stamp = new Date().toISOString().slice(0, 10);
    const name = `${type}${kind ? `-${kind.replace(/[^a-z]/g, "")}` : ""}-${stamp}`;
    if (format === "json") {
      return new Response(JSON.stringify({ type, exportedAt: new Date().toISOString(), count: rows.length, rows }, null, 2), {
        headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.json"`, "Cache-Control": "no-store" },
      });
    }
    return new Response("﻿" + rowsToCsv(rows), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"`, "Cache-Control": "no-store" },
    });
  } catch (err) {
    return jsonError(err);
  }
}
