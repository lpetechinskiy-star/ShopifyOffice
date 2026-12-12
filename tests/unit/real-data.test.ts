import { describe, expect, it } from "vitest";
import { cacheKey } from "@/server/external/cache";
import { cjError, cjMoney, cjProductUrl } from "@/server/external/cj";
import { tavilyError } from "@/server/external/tavily";
import { platformOf, priceFromText } from "@/server/research/prices";
import {
  bestCjMatch,
  cheapestVariant,
  nameMatch,
} from "@/server/research/suppliers";
import { isStale, sourceDate, sourceLine } from "@/lib/domain/sourced";

describe("24-hour cache key", () => {
  it("treats spacing and case as the same question", () => {
    expect(cacheKey("tavily", "search", { query: "  Desk  LAMP " })).toBe(
      cacheKey("tavily", "search", { query: "desk lamp" }),
    );
    expect(cacheKey("tavily", "search", { query: "desk lamp" })).not.toBe(
      cacheKey("cj", "search", { query: "desk lamp" }),
    );
    expect(
      cacheKey("tavily", "search", { query: "desk lamp", images: true }),
    ).not.toBe(cacheKey("tavily", "search", { query: "desk lamp" }));
  });
});

describe("prices from text", () => {
  it("takes the first real dollar price", () => {
    expect(priceFromText("Ergonomic lamp — $24.99 with free returns")).toBe(
      24.99,
    );
    expect(priceFromText("US $3.40 - 5.10 / piece")).toBe(3.4);
    expect(priceFromText("USD 1,299.00")).toBe(1299);
  });

  it("skips discounts, coupons and shipping lines", () => {
    expect(priceFromText("Save $5 today! Now $19.90")).toBe(19.9);
    expect(priceFromText("$5 off coupon. Price $12")).toBe(12);
    expect(priceFromText("Free shipping over $35. Only $18.50")).toBe(18.5);
  });

  it("returns null instead of guessing", () => {
    expect(priceFromText("Great reviews, ships fast")).toBeNull();
    expect(priceFromText("€15,00")).toBeNull();
  });

  it("names the platform by its host", () => {
    expect(platformOf("https://www.amazon.com/dp/B01")).toBe("Amazon");
    expect(platformOf("https://www.tiktok.com/shop/pdp/1")).toBe("TikTok Shop");
    expect(platformOf("https://de.aliexpress.com/item/1.html")).toBe(
      "AliExpress",
    );
    expect(platformOf("https://shop.example.org/x")).toBe("shop.example.org");
  });
});

describe("CJ helpers", () => {
  it("reads numbers, strings and ranges", () => {
    expect(cjMoney(9.4)).toEqual({ min: 9.4, max: 9.4 });
    expect(cjMoney("1.20 -- 3.40")).toEqual({ min: 1.2, max: 3.4 });
    expect(cjMoney("")).toBeNull();
    expect(cjMoney(null)).toBeNull();
  });

  it("matches products by name and refuses weak matches", () => {
    expect(nameMatch("led desk lamp", "LED Desk Lamps with USB")).toBe(1);
    const list = [
      { pid: "1", name: "Phone case" },
      { pid: "2", name: "Foldable LED desk lamp" },
    ];
    expect(bestCjMatch("led desk lamp", list)?.pid).toBe("2");
    expect(bestCjMatch("garden hose", list)).toBeNull();
  });

  it("picks the cheapest priced variant", () => {
    expect(
      cheapestVariant([
        { vid: "a", name: "Black", price: 7.2, image: null },
        { vid: "b", name: "White", price: 6.8, image: null },
        { vid: "c", name: "Gold", price: null, image: null },
      ])?.vid,
    ).toBe("b");
  });

  it("builds a product link", () => {
    expect(cjProductUrl("ABC-1", "LED Desk Lamp!")).toBe(
      "https://cjdropshipping.com/product/led-desk-lamp-p-ABC-1.html",
    );
  });
});

describe("errors in Russian, key never shown", () => {
  it("maps Tavily statuses", () => {
    expect(tavilyError(401, "bad").code).toBe("TAVILY_INVALID_KEY");
    const limit = tavilyError(432, "plan limit");
    expect([limit.code, limit.retryable]).toEqual(["TAVILY_PLAN_LIMIT", false]);
    expect(limit.hint).toMatch(/без вашего решения/);
    expect(tavilyError(429, "").retryable).toBe(true);
    expect(tavilyError(null, "ECONNRESET").code).toBe("TAVILY_NETWORK");
    expect(
      tavilyError(400, "key tvly-secret-123456 is wrong", "tvly-secret-123456")
        .detail,
    ).not.toContain("tvly-secret-123456");
  });

  it("maps CJ answers", () => {
    expect(cjError(400, "Invalid apiKey").code).toBe("CJ_INVALID_KEY");
    expect(cjError(200, "Too many requests, QPS limit").code).toBe(
      "CJ_RATE_LIMIT",
    );
    expect(cjError(502, "").code).toBe("CJ_SERVER");
    expect(
      cjError(400, "key CJ12345678901234567 bad", "CJ12345678901234567").detail,
    ).not.toContain("CJ12345678901234567");
  });
});

describe("rule of numbers", () => {
  const now = new Date("2026-12-12T12:00:00Z").getTime();
  it("marks data older than 7 days as stale", () => {
    expect(isStale(new Date(now - 6 * 86_400_000), now)).toBe(false);
    expect(isStale(new Date(now - 8 * 86_400_000), now)).toBe(true);
    expect(isStale(null, now)).toBe(false);
  });

  it("writes «$9.40 · CJ · 12.12.2026» or «нет данных»", () => {
    const date = new Date(2026, 11, 12, 10);
    expect(sourceDate(date)).toBe("12.12.2026");
    expect(sourceLine(9.4, { platform: "CJ", date })).toBe(
      "$9.40 · CJ · 12.12.2026",
    );
    expect(sourceLine(9.4, null)).toBe("нет данных");
    expect(sourceLine(null, { platform: "CJ", date })).toBe("нет данных");
  });
});
