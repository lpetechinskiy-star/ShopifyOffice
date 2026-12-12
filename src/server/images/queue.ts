import { db } from "@/lib/db";
import { count } from "@/lib/format";
import { DuplicateTaskError, enqueueTask } from "@/server/queue/queue";

/**
 * Queues the picture search for products without a picture (at most 50 per
 * task). Returns null when there is nothing to do.
 */
export async function queueMissingImages(): Promise<{
  taskId: string;
  count: number;
  duplicate: boolean;
} | null> {
  const products = await db.product.findMany({
    where: { images: { none: {} } },
    orderBy: [{ score: "desc" }, { createdAt: "desc" }],
    select: { id: true },
    take: 50,
  });
  if (products.length === 0) return null;
  try {
    const task = await enqueueTask({
      title: `Картинки для ${count(products.length, "товара", "товаров", "товаров")}`,
      kind: "product-images.find",
      agentId: null,
      input: { productIds: products.map((p) => p.id) },
      priority: 1,
      dedupeKey: "images:all",
    });
    return { taskId: task.id, count: products.length, duplicate: false };
  } catch (err) {
    if (err instanceof DuplicateTaskError)
      return {
        taskId: err.existingId,
        count: products.length,
        duplicate: true,
      };
    throw err;
  }
}
