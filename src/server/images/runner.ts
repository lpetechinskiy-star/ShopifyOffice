import { z } from "zod";
import { db } from "@/lib/db";
import type { TaskRunner } from "@/server/agents/types";
import { isAbortError } from "@/server/errors";
import { findProductImages } from "@/server/images/find";

/**
 * «Найти картинки» / «Подтянуть картинки» for products found earlier: runs in
 * the worker like any task, so the browser and the per-host delays stay in
 * one place.
 */
export const ProductImagesInput = z.object({
  productIds: z.array(z.string().min(1)).min(1).max(50),
});

export const productImagesRunner: TaskRunner<
  z.infer<typeof ProductImagesInput>,
  unknown
> = {
  kind: "product-images.find",
  agentId: null,
  label: "Картинки товаров",
  needsLlm: false,
  inputSchema: ProductImagesInput,
  async run(ctx, input) {
    const found: Record<string, number> = {};
    let i = 0;
    for (const id of input.productIds) {
      ctx.checkpoint();
      const product = await db.product.findUnique({
        where: { id },
        select: { name: true },
      });
      i++;
      if (!product) continue;
      await ctx.progress(
        Math.round((i / input.productIds.length) * 95),
        `Картинки: ${product.name}`,
      );
      try {
        const r = await findProductImages(id, {
          signal: ctx.signal,
          llm: ctx.llm,
          log: (m) => ctx.log(m),
        });
        found[id] = r.added;
        await ctx.log(
          `«${product.name}»: добавлено ${r.added}, всего ${r.total}`,
        );
      } catch (err) {
        if (ctx.signal.aborted || isAbortError(err)) throw err;
        await ctx.log(
          `«${product.name}»: картинки не загружены — ${err instanceof Error ? err.message : String(err)}`,
          undefined,
          "warn",
        );
      }
    }
    const added = Object.values(found).reduce((a, b) => a + b, 0);
    return { products: input.productIds.length, added, found };
  },
};
