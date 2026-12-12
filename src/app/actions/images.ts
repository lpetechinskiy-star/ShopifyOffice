"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { count } from "@/lib/format";
import { DuplicateTaskError, enqueueTask } from "@/server/queue/queue";
import type { ActionResult } from "@/app/actions/tasks";

/**
 * Queues a picture search for products found earlier. The worker opens the
 * product's pages (or an image search) — nothing runs inside the web server.
 */
async function queue(
  productIds: string[],
  title: string,
  dedupeKey: string,
): Promise<ActionResult> {
  try {
    const task = await enqueueTask({
      title,
      kind: "product-images.find",
      agentId: null,
      input: { productIds },
      priority: 1,
      dedupeKey,
    });
    refresh();
    return {
      ok: true,
      message: "Поиск картинок поставлен в очередь",
      id: task.id,
    };
  } catch (err) {
    if (err instanceof DuplicateTaskError)
      return {
        ok: false,
        message: "Поиск картинок уже идёт",
        id: err.existingId,
      };
    console.error("[actions] images", err);
    return {
      ok: false,
      message: "Не удалось поставить поиск картинок в очередь",
    };
  }
}

export async function findImagesAction(
  productId: string,
): Promise<ActionResult> {
  const product = await db.product.findUnique({
    where: { id: productId },
    select: { id: true, name: true },
  });
  if (!product) return { ok: false, message: "Товар не найден" };
  return queue(
    [product.id],
    `Картинки: ${product.name}`,
    `images:${product.id}`,
  );
}

export async function fetchAllImagesAction(): Promise<ActionResult> {
  const products = await db.product.findMany({
    where: { images: { none: {} } },
    orderBy: [{ score: "desc" }, { createdAt: "desc" }],
    select: { id: true },
    take: 50,
  });
  if (products.length === 0)
    return { ok: true, message: "У всех товаров уже есть картинки" };
  const r = await queue(
    products.map((p) => p.id),
    `Картинки для ${count(products.length, "товара", "товаров", "товаров")}`,
    "images:all",
  );
  return r.ok
    ? {
        ...r,
        message: `Поиск картинок для ${count(products.length, "товара", "товаров", "товаров")} поставлен в очередь`,
      }
    : r;
}
