import { expect, test } from "@playwright/test";

const AGENTS = ["product-hunter", "market-analyst", "supplier-manager", "ad-strategist", "profit-analyst", "store-manager"];

test.describe("Shopify AI Command Center — Stage 1", () => {
  test("sidebar lists all 13 sections and shows live system status", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Основная навигация" }).first();
    await expect(nav.getByRole("link")).toHaveCount(13);
    await expect(page.getByText("SQLite").first()).toBeVisible();
    await expect(page.getByText("Подключена").first()).toBeVisible();
  });

  test("office shows six idle agents when no tasks exist (no fake work)", async ({ page }) => {
    await page.goto("/office");
    // Streamed server HTML briefly sits in a hidden container before React moves it into <main>.
    const main = page.locator("main");
    for (const id of AGENTS) {
      await expect(main.getByTestId(`workstation-${id}`)).toHaveAttribute("data-activity", "idle");
    }
    const screen = main.getByTestId("wall-screen");
    await expect(screen).toContainText("Нет активных задач");
    await expect(screen).not.toContainText("DEMO");
  });

  test("clicking a workstation opens the agent page", async ({ page }) => {
    await page.goto("/office");
    await page.locator("main").getByTestId("workstation-profit-analyst").click();
    await expect(page).toHaveURL(/\/agents\/profit-analyst$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Felix");
    await expect(page.getByText("Нет активной задачи")).toBeVisible();
    await expect(page.getByTestId("agent-stats")).toContainText("Всего задач");
  });

  test("agent settings validate input and persist to SQLite", async ({ page }) => {
    await page.goto("/agents/market-analyst");
    const form = page.getByTestId("agent-settings-form");
    await form.getByLabel("Температура").fill("5");
    await form.getByRole("button", { name: "Сохранить" }).click();
    await expect(form).toContainText("Температура не может быть больше 2");

    await form.getByLabel("Температура").fill("0.4");
    await form.getByLabel("Дополнительные инструкции").fill("Фокус на товарах для дома");
    await form.getByRole("button", { name: "Сохранить" }).click();
    await expect(form).toContainText("Настройки сохранены");

    await page.reload();
    await expect(page.getByTestId("agent-settings-form").getByLabel("Температура")).toHaveValue("0.4");
    await expect(page.getByTestId("agent-settings-form").getByLabel("Дополнительные инструкции")).toHaveValue("Фокус на товарах для дома");
  });

  test("demo mode is clearly labelled and reversible", async ({ page }) => {
    await page.goto("/office");
    await expect(page.locator("main").getByTestId("ai-office")).toBeVisible();
    await page.locator("main").getByTestId("demo-toggle").click();
    await expect(page.getByTestId("demo-banner")).toBeVisible();
    await expect(page.getByTestId("wall-screen")).toContainText("DEMO");
    await expect(page.getByTestId("workstation-product-hunter")).toHaveAttribute("data-activity", "working");
    await page.getByTestId("demo-toggle").click();
    await expect(page.getByTestId("demo-banner")).toBeHidden();
    await expect(page.getByTestId("workstation-product-hunter")).toHaveAttribute("data-activity", "idle");
  });

  test("unknown agent shows 404 page", async ({ page }) => {
    await page.goto("/agents/ceo");
    await expect(page.getByText("Страница не найдена")).toBeVisible();
  });

  test("status API reports database ok and honest not-configured parts", async ({ request }) => {
    const res = await request.get("/api/system/status");
    expect(res.ok()).toBe(true);
    const body = await res.json();
    const state = Object.fromEntries(body.components.map((c: { id: string; state: string }) => [c.id, c.state]));
    expect(state.database).toBe("ok");
    expect(state.worker).toBe("not_configured");
    expect(state.browser).toBe("not_configured");
  });
});
