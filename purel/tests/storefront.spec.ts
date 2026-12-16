import { expect, test, type Page } from "@playwright/test";

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1440) < 768;

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function scrollThrough(page: Page) {
  const height = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < height; y += 500) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
    await page.waitForTimeout(60);
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("__keep")) localStorage.clear();
  });
});

test("home renders every section without errors, overflow or broken images", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Meet a Better Way to Clean Your Windows." })).toBeVisible();
  for (const name of [
    "Window Cleaning, Rethought.",
    "Simple by Design.",
    "Thoughtful Technology for Everyday Living.",
    "PUREL Window Cleaning Robot",
    "Made for Modern Living.",
    "Make Your Home a Little Smarter.",
  ]) {
    await expect(page.getByRole("heading", { name })).toHaveCount(1);
  }
  await expect(page.getByText("Discover a smarter way to care for your home.")).toBeVisible();

  await scrollThrough(page);
  await page.waitForLoadState("networkidle");
  const broken = await page.$$eval("img", (imgs) => imgs.filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.currentSrc || i.src));
  expect(broken).toEqual([]);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test("reduced motion: the page hydrates cleanly and shows a still frame instead of the scroll animation", async ({ page }) => {
  const errors = collectErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByTestId("scroll-story")).toHaveCount(0);
  await expect(page.getByAltText("PUREL partway through a cleaning cycle (concept render)")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("no invented social proof: reviews show an honest empty state", async ({ page }) => {
  await page.goto("/#reviews");
  await expect(page.getByTestId("reviews-empty")).toBeVisible();
  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(/verified buyer|★|\b\d(\.\d)? out of 5\b|bestseller|only \d+ left|sale ends/i);
});

test("cart: add, change quantity, persist, remove", async ({ page }) => {
  await page.goto("/#product");
  const section = page.getByTestId("product-section");
  await section.getByRole("radio", { name: "Graphite" }).click();
  await expect(section.getByRole("radio", { name: "Graphite" })).toHaveAttribute("aria-checked", "true");
  await section.getByRole("button", { name: "Increase quantity" }).click();
  await section.getByTestId("add-to-cart").click();

  const drawer = page.getByTestId("cart-drawer");
  await expect(drawer.getByRole("dialog", { name: /Your Bag/ })).toBeVisible();
  await expect(drawer.getByTestId("cart-line")).toHaveCount(1);
  await expect(drawer.getByTestId("cart-line")).toContainText("Graphite");
  await expect(drawer.getByTestId("subtotal")).toHaveText("$398.00");
  await expect(page.getByTestId("cart-count")).toHaveText("2");

  await drawer.getByRole("button", { name: "Increase quantity" }).click();
  await expect(drawer.getByTestId("subtotal")).toHaveText("$597.00");

  // persists across reloads
  await page.evaluate(() => sessionStorage.setItem("__keep", "1"));
  await page.reload();
  await expect(page.getByTestId("cart-count")).toHaveText("3");
  await page.getByTestId("cart-button").click();
  await expect(drawer.getByTestId("subtotal")).toHaveText("$597.00");

  await drawer.getByRole("button", { name: /Remove/ }).click();
  await expect(drawer.getByText("Your bag is empty")).toBeVisible();
  await expect(page.getByTestId("cart-count")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
});

test("demo checkout is clearly labelled and collects nothing", async ({ page }) => {
  await page.goto("/#product");
  await page.getByTestId("add-to-cart").click();
  await page.getByTestId("checkout-link").click();
  await expect(page).toHaveURL(/\/checkout$/);
  await expect(page.getByTestId("demo-notice")).toContainText("demo store");
  await expect(page.getByRole("button", { name: /Checkout unavailable in demo/ })).toBeDisabled();
  await expect(page.locator("input, textarea, select")).toHaveCount(0);
  await expect(page.getByTestId("cart-drawer")).toHaveCount(0);
  await expect(page.locator("#main").getByText("PUREL Window Cleaning Robot")).toBeVisible();
});

test("gallery: thumbnails, fullscreen viewer, zoom and keyboard", async ({ page }) => {
  await page.goto("/#product");
  const section = page.getByTestId("product-section");
  await section.getByRole("button", { name: "Show image 3" }).click();
  await expect(section.getByRole("button", { name: "Show image 3" })).toHaveAttribute("aria-current", "true");
  await section.getByRole("button", { name: /Open image 3 of 5/ }).click();
  const box = page.getByTestId("lightbox");
  await expect(box).toBeVisible();
  await expect(box).toContainText("3 / 5");
  await page.keyboard.press("ArrowRight");
  await expect(box).toContainText("4 / 5");
  await box.getByRole("button", { name: "Zoom in" }).click();
  await expect(box.getByRole("button", { name: "Zoom out" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(box).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveAttribute("data-scroll-locked", "true");
});

test("FAQ accordion toggles", async ({ page }) => {
  await page.goto("/#faq");
  const q = page.getByRole("button", { name: "Is it difficult to set up?" });
  await expect(q).toHaveAttribute("aria-expanded", "false");
  await q.click();
  await expect(q).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("region", { name: "Is it difficult to set up?" })).toBeVisible();
  await q.click();
  await expect(q).toHaveAttribute("aria-expanded", "false");
});

test("video loads nothing until play is pressed", async ({ page }) => {
  await page.goto("/#demo");
  const video = page.getByTestId("demo-video");
  await expect(video).toHaveAttribute("preload", "none");
  expect(await video.evaluate((v: HTMLVideoElement) => v.autoplay)).toBe(false);
  await page.getByRole("button", { name: /Play video/ }).click();
  await expect(video).toHaveAttribute("controls", "");
});

test("before/after slider responds to the keyboard", async ({ page }) => {
  await page.goto("/#rethought");
  const slider = page.getByRole("slider", { name: "Compare before and after" });
  await slider.focus();
  await page.keyboard.press("Home");
  await expect(slider).toHaveAttribute("aria-valuenow", "0");
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuenow", "4");
});

test("mobile menu: full screen, scroll lock, focus, escape", async ({ page }) => {
  test.skip(!isPhone(page), "phones only");
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Open menu" });
  await toggle.click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-scroll-locked", "true");
  await expect(menu.getByRole("button", { name: "Close menu" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(toggle).toBeFocused();
  await toggle.click();
  await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "FAQ" }).click();
  await expect(page.getByRole("dialog", { name: "Menu" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Questions, answered." })).toBeInViewport();
});

test("sticky add-to-cart bar: hidden on hero and on the purchase section", async ({ page }) => {
  test.skip(!isPhone(page), "phones only");
  await page.goto("/");
  const bar = page.getByTestId("sticky-atc");
  await expect(bar).toHaveCount(0);
  await page.locator("#how-it-works").scrollIntoViewIfNeeded();
  await expect(bar).toBeVisible();
  await page.locator("#product").evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(bar).toHaveCount(0);
  await page.locator("#faq").evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
  await expect(bar).toBeVisible();
  await bar.getByRole("button", { name: /Add PUREL Robot/ }).click();
  await expect(page.getByTestId("cart-drawer")).toBeVisible();
  await expect(page.getByTestId("cart-count")).toHaveText("1");
  await expect(bar).toHaveCount(0);
});

test("desktop header navigation is visible and anchors work", async ({ page }) => {
  test.skip(isPhone(page), "tablet and desktop");
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav).toBeVisible();
  await nav.getByRole("link", { name: "How It Works" }).click();
  await expect(page.getByRole("heading", { name: "Simple by Design." })).toBeInViewport();
  await expect(page.locator("header")).toHaveAttribute("data-scrolled", "true");
});

test("policy and info pages render", async ({ page }) => {
  for (const slug of ["about", "contact", "shipping", "returns", "privacy", "terms"]) {
    const res = await page.goto(`/info/${slug}`);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  const res = await page.goto("/info/does-not-exist");
  expect(res?.status()).toBe(404);
});
