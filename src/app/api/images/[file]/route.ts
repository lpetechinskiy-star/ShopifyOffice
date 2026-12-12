import fs from "node:fs/promises";
import path from "node:path";
import { connection } from "next/server";
import { FILE_RE, imagesDir } from "@/server/images/files";

/**
 * Serves stored product pictures from data/images. Only file names the app
 * itself writes are accepted; files never change, so they cache forever.
 */
export async function GET(
  _req: Request,
  ctx: { params: Promise<{ file: string }> },
) {
  await connection();
  const { file } = await ctx.params;
  if (!FILE_RE.test(file)) return new Response("Not found", { status: 404 });
  try {
    const bytes = await fs.readFile(path.join(imagesDir(), file));
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
