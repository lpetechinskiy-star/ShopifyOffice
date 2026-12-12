import { describe, expect, it } from "vitest";
import { absoluteImageUrl, pageImageCandidates } from "@/server/images/candidates";
import { extractFromHtml } from "@/server/research/extract";

describe("product picture candidates", () => {
  it("order: og:image → twitter:image → product markup → largest page picture", () => {
    const c = pageImageCandidates(
      {
        ogImage: "/og.jpg",
        twitterImage: "https://cdn.shop.com/tw.jpg",
        productImages: ["https://cdn.shop.com/ld.jpg", null],
        pageImages: [
          { src: "/small.jpg", width: 120, height: 120, area: 0, alt: "" },
          { src: "/logo.png", width: 600, height: 600, area: 0, alt: "Shop" },
          { src: "/mid.jpg", width: 0, height: 0, area: 300 * 300, alt: "Lamp" },
          { src: "/big.jpg", width: 1200, height: 0, area: 0, alt: "Lamp" },
        ],
      },
      "https://shop.com/p/lamp",
    );
    expect(c.map((x) => [x.origin, x.url])).toEqual([
      ["og_image", "https://shop.com/og.jpg"],
      ["twitter_image", "https://cdn.shop.com/tw.jpg"],
      ["product_markup", "https://cdn.shop.com/ld.jpg"],
      ["page_image", "https://shop.com/big.jpg"],
      ["page_image", "https://shop.com/mid.jpg"],
    ]);
    expect(c.every((x) => x.pageUrl === "https://shop.com/p/lamp")).toBe(true);
  });

  it("drops duplicates, data: URIs, svg and non-http addresses", () => {
    expect(absoluteImageUrl("data:image/png;base64,xx", null)).toBeNull();
    expect(absoluteImageUrl("https://a.com/x.svg", null)).toBeNull();
    expect(absoluteImageUrl("ftp://a.com/x.jpg", null)).toBeNull();
    const c = pageImageCandidates({ ogImage: "https://a.com/1.jpg", twitterImage: "https://a.com/1.jpg" }, null);
    expect(c).toHaveLength(1);
  });

  it("reads og:image and twitter:image from the page head", () => {
    const ex = extractFromHtml(
      `<head><meta content="https://a.com/og.jpg" property="og:image"><meta name="twitter:image" content="https://a.com/tw.jpg"></head>`,
    );
    expect(ex.ogImage).toBe("https://a.com/og.jpg");
    expect(ex.twitterImage).toBe("https://a.com/tw.jpg");
  });
});
