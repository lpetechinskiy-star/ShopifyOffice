import { describe, expect, it } from "vitest";
import { z } from "zod";
import { calculateUnitEconomics, scenarioGrid, type UnitEconomicsInput } from "@/lib/finance/unit-economics";
import { computeScore } from "@/lib/domain/scoring";
import { canonicalJson } from "@/lib/domain/approval";
import { csvToObjects, parseCsv, toCsv } from "@/lib/csv";
import { isAllowed, parseRobots } from "@/server/research/robots";
import { detectAccessBarrier, extractFromHtml, toNumber } from "@/server/research/extract";
import { sampleFromSchema } from "../support/fake-ollama";

const full: UnitEconomicsInput = {
  retailPrice: 40,
  costPrice: 8,
  shippingCost: 4,
  cpa: 12,
  paymentFeePercent: 2.9,
  paymentFeeFixed: 0.3,
  platformFeePercent: 2,
  taxPercent: 5,
  otherCostPerOrder: 1,
};

describe("unit economics", () => {
  it("computes every figure deterministically", () => {
    const r = calculateUnitEconomics(full);
    // fees = 40 × 4.9% + 0.30 = 2.26; gross = 40 − 12 − 2.26 = 25.74; taxes = 2
    expect(r.fees).toBe(2.26);
    expect(r.grossProfit).toBe(25.74);
    expect(r.taxes).toBe(2);
    expect(r.netProfit).toBe(10.74);
    expect(r.breakEvenCpa).toBe(22.74);
    expect(r.breakEvenRoas).toBe(1.76);
    expect(r.netMargin).toBe(0.2685);
    expect(r.complete).toBe(true);
    expect(r.missing).toEqual([]);
  });

  it("never guesses unknown inputs", () => {
    const r = calculateUnitEconomics({ ...full, costPrice: null, cpa: null });
    expect(r.grossProfit).toBeNull();
    expect(r.netProfit).toBeNull();
    expect(r.breakEvenCpa).toBeNull();
    expect(r.taxes).toBe(2);
    expect(r.complete).toBe(false);
    expect(r.missing.map((m) => m.key)).toEqual(["costPrice", "cpa"]);
  });

  it("warns when the product loses money even without ads", () => {
    const r = calculateUnitEconomics({ ...full, retailPrice: 10 });
    expect(r.breakEvenCpa).toBeLessThanOrEqual(0);
    expect(r.breakEvenRoas).toBeNull();
    expect(r.warnings.join(" ")).toMatch(/убыточен/);
  });

  it("rejects out-of-range values", () => {
    expect(() => calculateUnitEconomics({ ...full, taxPercent: 150 })).toThrow();
  });

  it("builds a price × CPA grid of full calculations", () => {
    const grid = scenarioGrid(full, [30, 40], [10, 20]);
    expect(grid).toHaveLength(2);
    expect(grid[1].cells[0].result.netProfit).toBe(calculateUnitEconomics({ ...full, cpa: 10 }).netProfit);
  });
});

describe("product score", () => {
  const top = { problemSolving: 5, wowEffect: 5, audienceClarity: 5, evergreen: 5, demoability: 5 };
  it("caps opinion-only products at 60", () => {
    const s = computeScore(top, 0);
    expect(s.criteriaPoints).toBe(70);
    expect(s.total).toBe(60);
    expect(s.capped).toBe(true);
  });
  it("adds evidence points for up to three sources", () => {
    expect(computeScore(top, 2).total).toBe(90);
    expect(computeScore(top, 10).total).toBe(100);
  });
  it("clamps criteria to 1–5", () => {
    const s = computeScore({ problemSolving: 9, wowEffect: -3, audienceClarity: 3, evergreen: 3, demoability: 3 }, 1);
    expect(s.criteria.problemSolving).toBe(5);
    expect(s.criteria.wowEffect).toBe(1);
  });
});

describe("canonicalJson", () => {
  it("is independent of key order and ignores undefined", () => {
    expect(canonicalJson({ b: 1, a: { d: [1, { y: 2, x: 1 }], c: undefined } })).toBe(canonicalJson({ a: { d: [1, { x: 1, y: 2 }] }, b: 1 }));
    expect(canonicalJson({ a: 1 })).not.toBe(canonicalJson({ a: 2 }));
  });
});

describe("csv", () => {
  it("parses quotes, escaped quotes, CRLF and a BOM", () => {
    expect(parseCsv('﻿name,price\r\n"Brush, pet",12.5\r\n"He said ""hi""",3\r\n')).toEqual([
      ["name", "price"],
      ["Brush, pet", "12.5"],
      ['He said "hi"', "3"],
    ]);
  });
  it("accepts semicolon-delimited files and normalises headers", () => {
    expect(csvToObjects("Name;Price\nLamp;20\n")).toEqual([{ name: "Lamp", price: "20" }]);
  });
  it("guards against formula injection but keeps negative numbers", () => {
    const out = toCsv([{ a: "=HYPERLINK(1)", b: -5, c: "x,y" }]);
    expect(out).toBe('a,b,c\r\n\'=HYPERLINK(1),-5,"x,y"\r\n');
  });
  it("round-trips through parseCsv", () => {
    const rows = [{ name: 'Quote "q"', note: "line\nbreak" }];
    expect(csvToObjects(toCsv(rows))).toEqual(rows);
  });
});

describe("robots.txt", () => {
  const txt = `User-agent: *\nDisallow: /cart\nDisallow: /*?sort=\nAllow: /cart/public$\nCrawl-delay: 2\n\nUser-agent: BadBot\nDisallow: /`;
  const rules = parseRobots(txt);
  it("applies longest match with Allow winning ties", () => {
    expect(isAllowed(rules, "/products/lamp")).toBe(true);
    expect(isAllowed(rules, "/cart/checkout")).toBe(false);
    expect(isAllowed(rules, "/cart/public")).toBe(true);
    expect(isAllowed(rules, "/collections?sort=price")).toBe(false);
    expect(rules.crawlDelaySec).toBe(2);
  });
  it("uses the group that names the bot", () => {
    expect(isAllowed(parseRobots(txt, "BadBot"), "/products")).toBe(false);
  });
  it("respects deny_all", () => {
    expect(isAllowed({ mode: "deny_all", rules: [], crawlDelaySec: null }, "/")).toBe(false);
  });
});

describe("page extraction", () => {
  it("takes prices only from machine-readable markup", () => {
    const html = `<html><head><title>Lamp &amp; Co</title>
      <script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"Desk Lamp","offers":{"@type":"Offer","price":"29.99","priceCurrency":"USD"},"aggregateRating":{"ratingValue":"4.6","reviewCount":"1,204"}}</script>
      </head><body>Only $5 today!!!</body></html>`;
    const r = extractFromHtml(html);
    expect(r.title).toBe("Lamp & Co");
    expect(r.products).toHaveLength(1);
    expect(r.products[0].offer).toEqual({ price: 29.99, currency: "USD" });
    expect(r.products[0].reviewCount).toBe(1204);
    expect(extractFromHtml("<body>Only $5 today</body>").products).toEqual([]);
  });
  it("skips malformed JSON-LD", () => {
    expect(extractFromHtml('<script type="application/ld+json">{oops</script>').products).toEqual([]);
  });
  it("parses numbers conservatively", () => {
    expect(toNumber("$1,299.50")).toBe(1299.5);
    expect(toNumber("n/a")).toBeNull();
  });
  it("detects CAPTCHA, login walls and rate limits without bypassing them", () => {
    expect(detectAccessBarrier("Please verify you are human", 200)).toMatch(/CAPTCHA/);
    expect(detectAccessBarrier("", 429)).toMatch(/429/);
    expect(detectAccessBarrier("", 401)).toMatch(/авторизац/);
    expect(detectAccessBarrier("Normal product page", 200)).toBeNull();
  });
});

describe("fake Ollama schema sampler", () => {
  it("produces values that satisfy the schema", () => {
    const schema = z.object({
      title: z.string().min(3).max(40),
      level: z.enum(["low", "high"]),
      items: z.array(z.object({ n: z.number().int().min(1).max(5) })).min(2),
      note: z.string().nullable(),
    });
    const sample = sampleFromSchema(z.toJSONSchema(schema) as Record<string, unknown>);
    expect(schema.safeParse(sample).success).toBe(true);
  });
});
