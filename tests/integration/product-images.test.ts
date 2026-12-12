import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { saveSettings } from "@/server/settings";
import { imagePath } from "@/server/images/files";
import { attachCandidates, attachImage, storeImageBytes } from "@/server/images/store";
import { findProductImages } from "@/server/images/find";
import { pageImageCandidates, type PageImage } from "@/server/images/candidates";
import { COLLECT_PAGE_IMAGES } from "@/server/research/browser";

/** Pictures are stored once as webp 160/800; tiny or broken files are skipped. */
const png = (w: number, h: number) =>
  sharp({ create: { width: w, height: h, channels: 3, background: { r: 200, g: 120, b: 40 } } }).png().toBuffer();

let productId: string;
beforeEach(async () => {
  await db.productImage.deleteMany();
  await db.source.deleteMany();
  await db.product.deleteMany();
  productId = (await db.product.create({ data: { name: "Настольная лампа", nameEn: "desk lamp" } })).id;
});

describe("stored pictures", () => {
  it("writes a 160 px square preview and an 800 px picture", async () => {
    const size = await storeImageBytes("a".repeat(20), await png(1600, 1000));
    expect(size).toEqual({ width: 1600, height: 1000 });
    const thumb = await sharp(imagePath("a".repeat(20), 160)).metadata();
    const large = await sharp(imagePath("a".repeat(20), 800)).metadata();
    expect([thumb.format, thumb.width, thumb.height]).toEqual(["webp", 160, 160]);
    expect([large.format, large.width, large.height]).toEqual(["webp", 800, 500]);
  });

  it("skips pictures under 200 px and broken files", async () => {
    const fetchBytes = vi.fn(async (url: string) => (url.endsWith("small.png") ? png(150, 400) : Buffer.from("not an image")));
    expect(await attachImage(productId, { url: "https://a.com/small.png", origin: "og_image", pageUrl: null }, undefined, fetchBytes)).toEqual({
      skipped: "слишком маленькая (150×400)",
    });
    expect(await attachImage(productId, { url: "https://a.com/broken.jpg", origin: "og_image", pageUrl: null }, undefined, fetchBytes)).toEqual({
      skipped: "файл не является картинкой или повреждён",
    });
    expect(await db.productImage.count()).toBe(0);
  });

  it("never downloads the same picture twice, keeps the source page, caps at 4", async () => {
    const fetchBytes = vi.fn(async () => png(900, 900));
    const c = { url: "https://shop.com/lamp.jpg", origin: "og_image" as const, pageUrl: "https://shop.com/p/lamp" };
    expect(await attachImage(productId, c, undefined, fetchBytes)).toBe("added");
    expect(await attachImage(productId, c, undefined, fetchBytes)).toBe("known");
    const other = (await db.product.create({ data: { name: "Другая лампа" } })).id;
    expect(await attachImage(other, c, undefined, fetchBytes)).toBe("added");
    expect(fetchBytes).toHaveBeenCalledTimes(1);
    const row = await db.productImage.findFirstOrThrow({ where: { productId } });
    expect(row).toMatchObject({ url: c.url, pageUrl: c.pageUrl, origin: "og_image", width: 900, height: 900 });

    const many = Array.from({ length: 6 }, (_, i) => ({ url: `https://shop.com/${i}.jpg`, origin: "page_image" as const, pageUrl: null }));
    await attachCandidates(productId, many, { fetchBytes });
    expect(await db.productImage.count({ where: { productId } })).toBe(4);
  });
});

describe("finding pictures for a product", () => {
  let server: http.Server;
  let searxUrl: string;
  const queries: string[] = [];
  beforeAll(async () => {
    server = http.createServer((req, res) => {
      const url = new URL(req.url ?? "/", "http://x");
      queries.push(`${url.searchParams.get("categories")}:${url.searchParams.get("q")}`);
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ results: [{ img_src: "https://img.example.com/desk-lamp.jpg", url: "https://example.com/desk-lamp", title: "Desk lamp" }] }));
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    searxUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(async () => {
    await new Promise((r) => server.close(r));
    await saveSettings("search", { searxngUrl: null });
  });

  it("takes the picture from a page the agent opened, without searching", async () => {
    await saveSettings("search", { searxngUrl: searxUrl });
    const images = pageImageCandidates({ ogImage: "https://shop.com/og.jpg" }, "https://shop.com/p/lamp");
    await db.source.create({ data: { url: "https://shop.com/p/lamp", method: "browser", status: "ok", dataType: "product_page", productId, data: JSON.stringify({ images }) } });
    queries.length = 0;
    const r = await findProductImages(productId, { fetchBytes: async () => png(800, 800), refetchPages: 0 });
    expect(r).toMatchObject({ added: 1, total: 1, searched: false });
    expect(queries).toHaveLength(0);
    expect(await db.productImage.findFirstOrThrow({ where: { productId } })).toMatchObject({ origin: "og_image", pageUrl: "https://shop.com/p/lamp" });
  });

  it("without pages, searches images by the English name", async () => {
    await saveSettings("search", { searxngUrl: searxUrl });
    queries.length = 0;
    const r = await findProductImages(productId, { fetchBytes: async () => png(640, 480), refetchPages: 0 });
    expect(queries).toEqual(["images:desk lamp product"]);
    expect(r).toMatchObject({ added: 1, searched: true });
    expect(await db.productImage.findFirstOrThrow({ where: { productId } })).toMatchObject({
      origin: "image_search",
      url: "https://img.example.com/desk-lamp.jpg",
      pageUrl: "https://example.com/desk-lamp",
    });
  });

  it("without pages and without a search service, adds nothing and says why", async () => {
    await saveSettings("search", { searxngUrl: null });
    const log = vi.fn(async () => undefined);
    const r = await findProductImages(productId, { fetchBytes: async () => png(640, 480), refetchPages: 0, log });
    expect(r.total).toBe(0);
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/не настроен/));
  });
});

describe("the in-page script", () => {
  it("finds the largest product picture and skips logos in a real Chromium", async () => {
    const { chromium } = await import("playwright");
    const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {});
    try {
      const page = await browser.newPage();
      await page.setContent(`<img src="/logo.png" width="300" height="300" alt="Shop logo">
        <img src="/thumb.jpg" width="80" height="80">
        <img srcset="/lamp-400.jpg 400w, /lamp-1200.jpg 1200w" src="/lamp-400.jpg" alt="Lamp">
        <img data-src="/lamp-side.jpg" width="500" height="500" alt="Lamp side">`);
      const found = (await page.evaluate(COLLECT_PAGE_IMAGES)) as PageImage[];
      const c = pageImageCandidates({ pageImages: found }, "https://shop.com/p/lamp");
      expect(c.map((x) => x.url)).toEqual(["https://shop.com/lamp-1200.jpg", "https://shop.com/lamp-side.jpg"]);
    } finally {
      await browser.close();
    }
  });
});

afterAll(() => {
  expect(fs.existsSync(process.env.IMAGES_DIR ?? "")).toBe(true);
});
