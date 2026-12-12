import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Tavily and CJ are never called for real in tests: the SDK and the CJ HTTP
 * API are replaced with doubles that answer like the real services.
 */
const tv = vi.hoisted(() => {
  process.env.CJ_MIN_GAP_MS = "0";
  return {
    search: vi.fn(),
    extract: vi.fn(),
  };
});

vi.mock("@tavily/core", () => {
  class TavilyRequestError extends Error {
    constructor(
      message: string,
      public status: number,
    ) {
      super(message);
    }
  }
  return {
    tavily: () => ({ search: tv.search, extract: tv.extract }),
    createTransport: () => ({
      get: async () => ({
        account: {
          current_plan: "Researcher",
          plan_usage: 12,
          plan_limit: 1000,
        },
      }),
    }),
    TavilyRequestError,
  };
});
vi.mock("next/cache", () => ({
  refresh: () => undefined,
  revalidatePath: () => undefined,
}));

import { db } from "@/lib/db";
import { setSecret } from "@/server/ai/secrets";
import { monthUsage } from "@/server/external/cache";
import { tavilySearch } from "@/server/external/tavily";
import { collectCompetitorPrices } from "@/server/research/prices";
import { PAGE_PRICE_NOTE, sourceSuppliers } from "@/server/research/suppliers";
import { imageSearch, webSearch } from "@/server/research/search";
import { saveApiKeyAction, testTavilyAction } from "@/app/actions/settings";

const logs: string[] = [];
const log = async (m: string) => {
  logs.push(m);
};

function cjFetch(
  products: { pid: string; productNameEn: string; sellPrice: string }[],
) {
  const calls: string[] = [];
  const reply = (data: unknown) =>
    new Response(
      JSON.stringify({ code: 200, result: true, message: "Success", data }),
      { status: 200 },
    );
  const fn = vi.fn(
    async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(String(input));
      // pictures (robots.txt, image files) are not CJ API calls
      if (!url.pathname.includes("/api2.0/"))
        return new Response("not found", { status: 404 });
      calls.push(url.pathname.replace(/^.*\/v1/, ""));
      if (url.pathname.endsWith("/authentication/getAccessToken")) {
        expect(JSON.parse(String(init?.body))).toEqual({
          apiKey: "CJ-test-key-0123456789",
        });
        return reply({
          accessToken: "token-abcdefghij",
          accessTokenExpiryDate: new Date(
            Date.now() + 15 * 86_400_000,
          ).toISOString(),
        });
      }
      expect(new Headers(init?.headers).get("CJ-Access-Token")).toBe(
        "token-abcdefghij",
      );
      if (url.pathname.endsWith("/product/list"))
        return reply({ list: products });
      if (url.pathname.endsWith("/product/query"))
        return reply({
          productNameEn: "Foldable LED Desk Lamp",
          productImage: "https://cf.cjdropshipping.com/lamp.jpg",
          sellPrice: "6.80 -- 7.20",
          variants: [
            { vid: "v-black", variantNameEn: "Black", variantSellPrice: 7.2 },
            { vid: "v-white", variantNameEn: "White", variantSellPrice: 6.8 },
          ],
        });
      if (url.pathname.endsWith("/logistic/freightCalculate")) {
        expect(JSON.parse(String(init?.body))).toMatchObject({
          endCountryCode: "US",
          products: [{ vid: "v-white", quantity: 1 }],
        });
        return reply([
          {
            logisticName: "CJPacket Ordinary",
            logisticPrice: 4.1,
            logisticAging: "7-12",
          },
          {
            logisticName: "USPS+",
            logisticPrice: "3.55",
            logisticAging: "6-10",
          },
        ]);
      }
      return new Response("not found", { status: 404 });
    },
  );
  return { fn, calls };
}

let productId: string;
let taskId: string;
let task2: string;
beforeEach(async () => {
  vi.unstubAllGlobals();
  tv.search.mockReset();
  tv.extract.mockReset();
  logs.length = 0;
  await db.pricePoint.deleteMany();
  await db.supplier.deleteMany();
  await db.productImage.deleteMany();
  await db.source.deleteMany();
  await db.task.deleteMany();
  await db.product.deleteMany();
  await db.apiCache.deleteMany();
  await db.apiUsage.deleteMany();
  await db.setting.deleteMany({ where: { key: { startsWith: "secret." } } });
  await setSecret("tavily", "tvly-test-key-0123456789");
  productId = (
    await db.product.create({
      data: { name: "Настольная лампа", nameEn: "LED desk lamp" },
    })
  ).id;
  taskId = (await db.task.create({ data: { title: "test 1" } })).id;
  task2 = (await db.task.create({ data: { title: "test 2" } })).id;
});

afterAll(async () => {
  await db.setting.deleteMany({ where: { key: { startsWith: "secret." } } });
  vi.unstubAllGlobals();
});

describe("Tavily: credits are spent once a day per question", () => {
  it("serves a repeated search from the cache and counts credits", async () => {
    tv.search.mockResolvedValue({
      results: [
        { url: "https://a.com/x", title: "X", content: "about x", score: 0.9 },
      ],
      images: [],
      usage: { credits: 1 },
    });
    const first = await tavilySearch("LED desk lamp");
    const again = await tavilySearch("  led   DESK lamp ");
    expect(tv.search).toHaveBeenCalledTimes(1);
    expect([first.cached, again.cached]).toEqual([false, true]);
    expect(again.results[0].url).toBe("https://a.com/x");
    expect(await monthUsage("tavily")).toMatchObject({
      credits: 1,
      requests: 1,
      cached: 1,
    });
  });

  it("uses Tavily for web search and its pictures for image search", async () => {
    tv.search.mockImplementation(
      async (_q: string, o: { includeImages?: boolean }) => ({
        results: [
          { url: "https://shop.com/lamp", title: "Lamp", content: "A lamp" },
        ],
        images: o.includeImages
          ? [
              { url: "https://img.shop.com/lamp.jpg", description: "LED lamp" },
              "https://img.shop.com/lamp2.jpg",
            ]
          : [],
        usage: { credits: 1 },
      }),
    );
    expect(await webSearch("lamp")).toEqual([
      { url: "https://shop.com/lamp", title: "Lamp", snippet: "A lamp" },
    ]);
    const imgs = await imageSearch("lamp product");
    expect(imgs.map((i) => i.imageUrl)).toEqual([
      "https://img.shop.com/lamp.jpg",
      "https://img.shop.com/lamp2.jpg",
    ]);
    expect(tv.search.mock.calls[1][1]).toMatchObject({ includeImages: true });
  });

  it("«Проверить» reports the plan without spending credits", async () => {
    const r = await testTavilyAction();
    expect(r).toMatchObject({
      ok: true,
      message:
        "Tavily работает · тариф Researcher · использовано 12 из 1000 кредитов",
    });
    expect(tv.search).not.toHaveBeenCalled();
  });
});

describe("competitor prices", () => {
  it("keeps only prices shown in listings, with platform, link and date", async () => {
    tv.search.mockResolvedValue({
      results: [
        {
          url: "https://www.amazon.com/dp/B0LAMP",
          title: "LED Desk Lamp",
          content: "Price: $29.99. 4.5 stars",
        },
        {
          url: "https://www.walmart.com/ip/123",
          title: "Desk lamp LED",
          content: "Now $24.50 — save $5",
        },
        {
          url: "https://www.etsy.com/listing/9",
          title: "Handmade lamp",
          content: "Beautiful lamp, ships worldwide",
        },
        {
          url: "https://www.tiktok.com/shop/pdp/77",
          title: "Lamp",
          content: "US $19.90 flash sale",
        },
      ],
      images: [],
      usage: { credits: 1 },
    });
    const found = await collectCompetitorPrices(
      { id: productId, name: "Настольная лампа" },
      "LED desk lamp",
      { taskId, log },
    );
    expect(found.map((f) => `${f.platform} ${f.amount}`)).toEqual([
      "Amazon 29.99",
      "Walmart 24.5",
      "TikTok Shop 19.9",
    ]);
    expect(tv.search.mock.calls[0][1].includeDomains).toEqual([
      "amazon.com",
      "etsy.com",
      "tiktok.com",
      "walmart.com",
    ]);
    const points = await db.pricePoint.findMany({
      where: { productId, kind: "competitor" },
    });
    expect(points).toHaveLength(3);
    expect(
      points.every((p) => p.url && p.sourceId && p.basis === "search_snippet"),
    ).toBe(true);
    // retail price = the median listing, with its own source
    const product = await db.product.findUniqueOrThrow({
      where: { id: productId },
    });
    expect(product.retailPrice).toBe(24.5);
    expect(
      (
        await db.source.findUniqueOrThrow({
          where: { id: product.retailSourceId! },
        })
      ).url,
    ).toBe("https://www.walmart.com/ip/123");
  });

  it("says «нет данных» without a key", async () => {
    await setSecret("tavily", null);
    expect(
      await collectCompetitorPrices({ id: productId, name: "x" }, "x", {
        taskId,
        log,
      }),
    ).toEqual([]);
    expect(logs.join(" ")).toMatch(/нет ключа Tavily/);
  });
});

describe("suppliers", () => {
  it("takes CJ price, variants and the US shipping quote — once a day", async () => {
    await setSecret("cj", "CJ-test-key-0123456789");
    const cj = cjFetch([
      { pid: "P-1", productNameEn: "Phone case", sellPrice: "1.00" },
      {
        pid: "P-2",
        productNameEn: "Foldable LED Desk Lamp",
        sellPrice: "6.80 -- 7.20",
      },
    ]);
    vi.stubGlobal("fetch", cj.fn);
    const out = await sourceSuppliers({ id: productId }, "LED desk lamp", {
      taskId,
      log,
    });
    expect(out).toHaveLength(1);
    const s = await db.supplier.findFirstOrThrow({ where: { productId } });
    expect(s).toMatchObject({
      platform: "CJ",
      priceBasis: "api",
      unitPrice: 6.8,
      shippingCost: 3.55,
      shippingDaysMin: 6,
      shippingDaysMax: 10,
      externalId: "P-2",
      priceNote: null,
    });
    expect(s.priceCheckedAt).toBeInstanceOf(Date);
    expect(JSON.parse(s.variants)).toHaveLength(2);
    expect(JSON.parse(s.shippingOptions)[0]).toMatch(/USPS\+: \$3.55/);
    const points = await db.pricePoint.findMany({
      where: { productId },
      orderBy: { kind: "asc" },
    });
    expect(points.map((p) => `${p.kind} ${p.amount} ${p.platform}`)).toEqual([
      "shipping 3.55 CJ",
      "supplier 6.8 CJ",
    ]);
    expect(cj.calls).toEqual([
      "/authentication/getAccessToken",
      "/product/list",
      "/product/query",
      "/logistic/freightCalculate",
    ]);

    // the same question tomorrow is new; today it comes from the cache and the saved token
    await sourceSuppliers({ id: productId }, "LED desk lamp", {
      taskId: task2,
      log,
    });
    expect(cj.calls).toHaveLength(4);
    expect(await db.supplier.count({ where: { productId } })).toBe(1);
    expect(await monthUsage("cj")).toMatchObject({ requests: 4, cached: 3 });
  });

  it("falls back to AliExpress/Alibaba pages, marked «цена со страницы, без доставки»", async () => {
    await setSecret("cj", "CJ-test-key-0123456789");
    vi.stubGlobal(
      "fetch",
      cjFetch([{ pid: "P-1", productNameEn: "Phone case", sellPrice: "1.00" }])
        .fn,
    );
    tv.search.mockResolvedValue({
      results: [
        {
          url: "https://www.alibaba.com/product-detail/lamp_1.html",
          title: "LED lamp wholesale",
          content: "US $3.10-4.20 / piece. MOQ 100",
        },
        {
          url: "https://www.aliexpress.com/item/100.html",
          title: "LED desk lamp",
          content: "US $8.15 | 1,200 sold",
        },
      ],
      images: [],
      usage: { credits: 1 },
    });
    const out = await sourceSuppliers({ id: productId }, "LED desk lamp", {
      taskId,
      log,
    });
    expect(out.map((o) => o.platform).sort()).toEqual([
      "AliExpress",
      "Alibaba",
    ]);
    const rows = await db.supplier.findMany({
      where: { productId },
      orderBy: { unitPrice: "asc" },
    });
    expect(
      rows.map((r) => [
        r.platform,
        r.unitPrice,
        r.priceNote,
        r.shippingCost,
        r.priceBasis,
      ]),
    ).toEqual([
      ["Alibaba", 3.1, PAGE_PRICE_NOTE, null, "search_snippet"],
      ["AliExpress", 8.15, PAGE_PRICE_NOTE, null, "search_snippet"],
    ]);
    expect(logs.join(" ")).toMatch(/CJ: «LED desk lamp» не найден/);
  });

  it("without a CJ key goes straight to the marketplaces", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    tv.search.mockResolvedValue({
      results: [],
      images: [],
      usage: { credits: 1 },
    });
    expect(
      await sourceSuppliers({ id: productId }, "LED desk lamp", {
        taskId,
        log,
      }),
    ).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(logs.join(" ")).toMatch(/CJ не подключён/);
  });
});

describe("saving the first Tavily key", () => {
  it("queues pictures for products that have none, and never echoes the key", async () => {
    await setSecret("tavily", null);
    const form = new FormData();
    form.set("apiKey", "tvly-new-key-0123456789");
    const r = await saveApiKeyAction(
      "tavily",
      { ok: false, message: "", mask: null },
      form,
    );
    expect(r.ok).toBe(true);
    expect(r.message).toMatch(/Подтягиваю картинки для 1 товара/);
    expect(JSON.stringify(r)).not.toContain("tvly-new-key-0123456789");
    const task = await db.task.findFirstOrThrow({
      where: { kind: "product-images.find" },
    });
    expect(JSON.parse(task.input).productIds).toEqual([productId]);
  });

  it("refuses text that is not a Tavily key", async () => {
    const form = new FormData();
    form.set("apiKey", "sk-something-else");
    const r = await saveApiKeyAction(
      "tavily",
      { ok: false, message: "", mask: null },
      form,
    );
    expect(r).toMatchObject({
      ok: false,
      message: "Это не похоже на ключ Tavily",
    });
  });
});
