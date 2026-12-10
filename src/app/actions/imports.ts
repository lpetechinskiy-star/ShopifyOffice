"use server";

import "@/lib/zod-ru";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { csvToObjects } from "@/lib/csv";
import type { ActionResult } from "@/app/actions/tasks";

const MAX_BYTES = 1_000_000;
const MAX_ROWS = 500;

const num = z
  .string()
  .optional()
  .transform((v) => {
    if (!v) return null;
    const n = Number(v.replace(/[$\s]/g, "").replace(",", "."));
    return Number.isFinite(n) && n >= 0 ? n : null;
  });
const url = z
  .string()
  .optional()
  .transform((v) => (v && /^https?:\/\//i.test(v) ? v.slice(0, 2000) : null));

const ProductRow = z.object({ name: z.string().trim().min(2).max(120), category: z.string().max(80).optional(), problem: z.string().max(400).optional(), description: z.string().max(600).optional(), price: num, cost: num, url });
const SupplierRow = z.object({ name: z.string().trim().min(2).max(120), product: z.string().max(120).optional(), url, unit_price: num, shipping_cost: num, moq: num, shipping_days_min: num, shipping_days_max: num });

async function readFile(form: FormData): Promise<{ text: string; name: string } | string> {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return "Выберите CSV-файл";
  if (file.size > MAX_BYTES) return "Файл больше 1 МБ";
  return { text: await file.text(), name: file.name.slice(0, 120) };
}

/**
 * CSV import. Imported values are user-provided data: they are stored with
 * a "csv_import" source (reliability "unverified") so the origin stays visible.
 */
export async function importCsvAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const kind = form.get("kind");
  const file = await readFile(form);
  if (typeof file === "string") return { ok: false, message: file };
  const rows = csvToObjects(file.text).slice(0, MAX_ROWS);
  if (rows.length === 0) return { ok: false, message: "В файле нет строк с данными" };
  let created = 0;
  const skipped: number[] = [];
  try {
    if (kind === "products") {
      for (const [i, raw] of rows.entries()) {
        const r = ProductRow.safeParse(raw);
        if (!r.success) {
          skipped.push(i + 2);
          continue;
        }
        const p = await db.product.create({
          data: { name: r.data.name, category: r.data.category || null, problem: r.data.problem || null, description: r.data.description ?? "", status: "new", scoreRationale: "Импортировано из CSV — оценка не рассчитывалась. Запустите исследование товара." },
        });
        const src = await db.source.create({
          data: { url: r.data.url ?? `csv:${file.name}`, title: `CSV: ${file.name}`, method: "csv_import", dataType: "csv", reliability: "unverified", productId: p.id, data: JSON.stringify(raw) },
        });
        if (r.data.price !== null || r.data.cost !== null) {
          await db.product.update({
            where: { id: p.id },
            data: { retailPrice: r.data.price, retailSourceId: r.data.price !== null ? src.id : null, costPrice: r.data.cost, costSourceId: r.data.cost !== null ? src.id : null },
          });
        }
        created++;
      }
    } else if (kind === "suppliers") {
      for (const [i, raw] of rows.entries()) {
        const r = SupplierRow.safeParse(raw);
        if (!r.success) {
          skipped.push(i + 2);
          continue;
        }
        const product = r.data.product ? await db.product.findFirst({ where: { name: r.data.product } }) : null;
        const src = await db.source.create({
          data: { url: r.data.url ?? `csv:${file.name}`, title: `CSV: ${file.name}`, method: "csv_import", dataType: "csv", reliability: "unverified", productId: product?.id ?? null, data: JSON.stringify(raw) },
        });
        await db.supplier.create({
          data: {
            name: r.data.name,
            url: r.data.url,
            productId: product?.id ?? null,
            unitPrice: r.data.unit_price,
            shippingCost: r.data.shipping_cost,
            moq: r.data.moq === null ? null : Math.round(r.data.moq),
            shippingDaysMin: r.data.shipping_days_min === null ? null : Math.round(r.data.shipping_days_min),
            shippingDaysMax: r.data.shipping_days_max === null ? null : Math.round(r.data.shipping_days_max),
            method: "csv_import",
            reliability: "unknown",
            verification: "not_verified",
            sourceId: src.id,
          },
        });
        created++;
      }
    } else {
      return { ok: false, message: "Неизвестный тип импорта" };
    }
  } catch (err) {
    console.error("[import] failed", err);
    return { ok: false, message: `Импорт прерван: ошибка базы данных. Импортировано: ${created}` };
  }
  refresh();
  const skip = skipped.length ? ` Пропущено строк: ${skipped.length} (${skipped.slice(0, 8).join(", ")}${skipped.length > 8 ? "…" : ""}) — нет имени или неверный формат.` : "";
  return { ok: created > 0, message: `Импортировано: ${created}.${skip}` };
}
