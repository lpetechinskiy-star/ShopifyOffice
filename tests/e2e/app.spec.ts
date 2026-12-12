import { expect, test } from "@playwright/test";

const AGENTS = ["product-hunter", "market-analyst", "supplier-manager", "ad-strategist", "profit-analyst", "store-manager"];

test.describe("88 · Командный центр", () => {
  test("sidebar lists all 13 sections and shows live system status", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Основная навигация" }).first();
    await expect(nav.getByRole("link")).toHaveCount(13);
    await expect(nav.getByRole("link", { name: /Офис/ })).toContainText("3D");
    // compact status: model, web search, queue; the full list on hover
    const status = page.getByTestId("sidebar-system");
    await expect(status.getByTestId("sidebar-status-model")).toContainText("Модель");
    await expect(status.getByTestId("sidebar-status-web")).toContainText("Поиск в сети");
    await expect(status.getByTestId("sidebar-status-queue")).toContainText("Очередь");
    // short words that fit: no worker runs during the tests
    await expect(status.getByTestId("sidebar-status-queue")).toContainText("не запущена");
    // Gemini is the default model; without a key it says so instead of pretending
    await expect(status.getByTestId("sidebar-status-model")).toContainText("нет ключа Gemini");
    await status.hover();
    await expect(page.getByRole("tooltip")).toContainText("SQLite");
    await expect(page.getByRole("tooltip")).toContainText("Подключена");
  });

  test("office shows six idle agents when no tasks exist (no fake work)", async ({ page }) => {
    await page.goto("/office");
    // Streamed server HTML briefly sits in a hidden container before React moves it into <main>.
    const main = page.locator("main");
    for (const id of AGENTS) {
      await expect(main.getByTestId(`workstation-${id}`)).toHaveAttribute("data-activity", "idle");
    }
    const screen = main.getByTestId("wall-screen").filter({ visible: true });
    await expect(screen).toContainText("Активных задач нет");
    await expect(screen).not.toContainText("ДЕМО");
  });

  test("agent name plates never overlap, and each opens its own agent", async ({ page }) => {
    for (const width of [1440, 1100]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/office?office=poster");
      const main = page.locator("main");
      await expect(main.getByTestId("plate-store-manager")).toBeVisible();
      const boxes = [];
      for (const id of AGENTS) {
        const box = await main.getByTestId(`plate-${id}`).boundingBox();
        expect(box, id).not.toBeNull();
        boxes.push({ id, ...box! });
      }
      for (const a of boxes)
        for (const b of boxes) {
          if (a.id >= b.id) continue;
          const apart =
            a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
          expect(apart, `${a.id} overlaps ${b.id} at ${width}px`).toBe(true);
        }
    }
    // a nearer desk's hit area covers part of Theo's desk: his name still opens Theo
    await page.locator("main").getByTestId("plate-market-analyst").click();
    await expect(page.getByTestId("agent-sheet")).toContainText("Theo");
  });

  test("clicking a workstation opens a side panel, then the agent page", async ({ page }) => {
    await page.goto("/office");
    await expect(page.locator("main").getByTestId("plate-profit-analyst")).toHaveText("Felix");
    await page.locator("main").getByTestId("workstation-profit-analyst").click();
    const sheet = page.getByTestId("agent-sheet");
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText("Felix");
    await expect(sheet).toContainText("Считает прибыль");
    await expect(sheet).toContainText("Последние результаты");
    await expect(sheet).toContainText("Готовых результатов пока нет");
    await sheet.getByTestId("agent-sheet-profile").click();
    await expect(page).toHaveURL(/\/agents\/profit-analyst$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Felix");
    await expect(page.getByText("Нет активной задачи")).toBeVisible();
    await expect(page.getByTestId("agent-stats")).toContainText("Всего задач");
  });

  test("3D office renders with WebGL and keeps the live overlay on top", async ({ page }) => {
    // headless Chromium renders WebGL on the CPU (SwiftShader): compiling the six
    // skinned avatars' shaders takes ~30 s there (well under a second on a GPU),
    // and clicks are only reliable once every person has sat down
    test.slow();
    // headless Chromium has no GPU: force the WebGL path instead of the poster fallback
    await page.goto("/office?office=low");
    const office = page.locator("main").getByTestId("ai-office");
    await expect(office).toHaveAttribute("data-render", "low");
    await expect(office.locator("canvas")).toBeVisible({ timeout: 30_000 });
    await expect(office).toHaveAttribute("data-people", "6", { timeout: 75_000 });
    await expect(office.getByTestId("wall-screen")).toContainText("Активных задач нет");
    await expect(office.getByTestId("workstation-market-analyst")).toHaveAttribute("data-activity", "idle");
    await office.getByTestId("workstation-store-manager").click();
    await page.getByTestId("agent-sheet").getByTestId("agent-sheet-profile").click();
    await expect(page).toHaveURL(/\/agents\/store-manager$/, { timeout: 15_000 });
  });

  test("ambient light stays decorative: hero shader and cursor glow never take input", async ({ page }) => {
    await page.goto("/market");
    const backdrop = page.locator("main .ambient-shader").first();
    await expect(backdrop).toHaveAttribute("aria-hidden", "true");
    await expect(backdrop).toHaveCSS("pointer-events", "none");
    // the glow follows a real mouse and must let clicks through to the UI below it
    await page.mouse.move(400, 300);
    await page.mouse.move(640, 200, { steps: 5 });
    const glow = page.getByTestId("cursor-glow");
    await expect(glow).toHaveCSS("pointer-events", "none");
    await page.goto("/");
    await page.mouse.move(640, 200, { steps: 3 });
    await page.locator("main").getByTestId("new-mission").click();
    await expect(page.getByTestId("mission-form")).toBeVisible();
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
    await expect(page.getByTestId("wall-screen").filter({ visible: true })).toContainText("ДЕМО");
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
    // No worker runs during UI tests; it must say so instead of pretending.
    expect(state.worker).toBe("offline");
    // Ollama is not available in CI: reported honestly, never "ok".
    expect(state.ollama).not.toBe("ok");
    expect(["ok", "not_configured", "warning"]).toContain(state.browser);
  });

  test("home figures come from SQLite: honest empty states, no 3D", async ({ page }) => {
    await page.goto("/");
    const main = page.locator("main");
    await expect(main.getByTestId("home-title")).toHaveText("Команда готова к работе");
    await expect(main.getByTestId("home-subtitle")).toContainText("Сейчас никто не работает");
    await expect(main.getByTestId("home-subtitle")).toContainText("Ничего не ждёт решения");
    // idle agents: six dark bars, none lit
    await expect(main.getByTestId("agent-bars").locator("span")).toHaveCount(6);
    await expect(main.getByTestId("agent-bars").locator("[data-on]")).toHaveCount(0);
    await expect(main.getByTestId("stat-found-value")).toHaveText("0");
    await expect(main.getByTestId("stat-margin-value")).toHaveText("—");
    await expect(main.getByTestId("stat-agents-value")).toContainText("0");
    await expect(main.getByTestId("best-finds")).toContainText("Пока нет находок — запустите миссию");
    await expect(main.getByTestId("team").getByRole("link")).toHaveCount(7);
    await expect(main.getByTestId("team")).toContainText("Свободна");
    await expect(main.getByTestId("path-found")).toContainText("0");
    await expect(main.getByTestId("ai-office")).toHaveCount(0);
    // three.js (it registers window.__THREE__ when loaded) never loads on the home page
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => "__THREE__" in window)).toBe(false);
    // demo figures are labelled
    await main.getByTestId("demo-toggle").click();
    await expect(main.getByTestId("stat-found")).toContainText("Демо");
    await expect(main.getByTestId("best-finds")).toContainText("Щётка для шерсти");
    await expect(main.getByTestId("home-subtitle")).toContainText("3 агента работают");
    await expect(main.getByTestId("home-subtitle")).toContainText("2 запроса ждут решения");
    await expect(main.getByTestId("agent-bars").locator("[data-on]")).toHaveCount(3);
  });

  test("office is a full-screen tab: sidebar slides out, Esc and the back button return home", async ({ page }) => {
    await page.goto("/");
    await page.locator("main").getByTestId("open-office").click();
    await expect(page).toHaveURL(/\/office$/);
    await expect(page.locator("html")).toHaveAttribute("data-immersive", "");
    await expect(page.locator("aside").first()).toHaveCSS("opacity", "0");
    const layer = page.getByTestId("office-immersive");
    await expect(layer).toBeVisible();
    await expect(page.locator("main").getByTestId("office-working-count")).toContainText("Сейчас никто не работает");
    await expect(page.locator("main").getByTestId("office-fullscreen")).toBeVisible();
    // the avatar bar opens the same side panel as a click on the desk
    await page.locator("main").getByTestId("office-avatar-ad-strategist").click();
    await expect(page.getByTestId("agent-sheet")).toContainText("Luna");
    // zoomed in: «Все сотрудники» goes back to everyone, the same agent again zooms in
    await page.locator("main").getByTestId("office-all").click();
    await expect(page.getByTestId("agent-sheet")).toBeHidden();
    await expect(page.locator("main").getByTestId("office-all")).toBeHidden();
    await page.locator("main").getByTestId("office-avatar-ad-strategist").click();
    await expect(page.getByTestId("agent-sheet")).toContainText("Luna");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("agent-sheet")).toBeHidden();
    await expect(page).toHaveURL(/\/office$/);
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("html")).not.toHaveAttribute("data-immersive", "");
    await page.goto("/office");
    await page.locator("main").getByTestId("office-back").click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("main").getByTestId("home-title")).toBeVisible();
  });

  test("statistics show an honest empty state without data", async ({ page }) => {
    await page.goto("/statistics");
    await expect(page.locator("main").getByText("Пока недостаточно данных")).toBeVisible();
  });

  test("a mission becomes a queued DAG that can be cancelled", async ({ page }) => {
    await page.goto("/");
    await page.locator("main").getByTestId("new-mission").click();
    const form = page.getByTestId("mission-form");
    await form.getByRole("textbox").first().fill("Найди товары для владельцев собак для рынка США");
    await form.getByRole("button", { name: "Запустить" }).click();
    await expect(form.getByRole("status")).toContainText("Миссия создана", { timeout: 90_000 });
    await form.getByRole("link", { name: "Открыть план" }).click();
    await expect(page).toHaveURL(/\/tasks\//);
    await expect(page.locator("main").getByTestId("task-logs")).toContainText("очередь");

    page.once("dialog", (d) => void d.accept());
    await page.locator("main").getByTestId("cancel-task").click();
    await expect(page.locator("main").getByText("Отменена").first()).toBeVisible();

    await page.goto("/tasks");
    await expect(page.locator("main").getByTestId("tasks-table")).toBeVisible();

    const csv = await page.request.get("/api/export/tasks?format=csv");
    expect(csv.ok()).toBe(true);
    expect(await csv.text()).toContain("cancelled");
  });

  test("profit calculator is deterministic and never guesses missing inputs", async ({ page }) => {
    await page.goto("/profit");
    const calc = page.locator("main").getByTestId("profit-calculator");
    await calc.getByTestId("calc-retailPrice").fill("40");
    await calc.getByTestId("calc-costPrice").fill("8");
    await expect(page.locator("main").getByTestId("profit-result")).toContainText("—");
    const values: Record<string, string> = { shippingCost: "4", cpa: "12", paymentFeePercent: "2.9", paymentFeeFixed: "0.3", platformFeePercent: "2", taxPercent: "5", otherCostPerOrder: "1" };
    for (const [k, v] of Object.entries(values)) await calc.getByTestId(`calc-${k}`).fill(v);
    await expect(page.locator("main").getByTestId("profit-result")).toContainText("$10.74");
    await expect(page.locator("main").getByTestId("profit-result")).toContainText("$22.74");
  });

  test("store and settings do not pretend integrations are connected", async ({ page }) => {
    await page.goto("/store");
    await expect(page.getByTestId("shopify-status").filter({ visible: true })).toContainText("Не подключён");
    await page.goto("/settings");
    await expect(page.getByTestId("integrations").filter({ visible: true })).toContainText("Не подключено");
    const main = page.locator("main");
    await expect(main.getByTestId("settings-ai")).toBeVisible();
    // the key field never shows the key itself
    await expect(main.getByTestId("gemini-key-input")).toHaveAttribute("type", "password");
    await main.getByTestId("model-test").getByRole("button").click();
    // no key in CI: Gemini (the default) says so plainly
    await expect(main.getByTestId("model-test-result")).toContainText("API-ключ Gemini", { timeout: 30_000 });
    // Tavily and CJ keys: masked fields, «Проверить» says plainly that no key is set
    await expect(main.getByTestId("tavily-key-input")).toHaveAttribute("type", "password");
    await expect(main.getByTestId("cj-key-input")).toHaveAttribute("type", "password");
    await main.getByTestId("tavily-test").getByRole("button").click();
    await expect(main.getByTestId("tavily-test-result")).toContainText("Не задан API-ключ Tavily");
    await main.getByTestId("cj-test").getByRole("button").click();
    await expect(main.getByTestId("cj-test-result")).toContainText("Не задан API-ключ CJ");
    await expect(main.getByTestId("tavily-usage")).toContainText("0");
  });

  test("agent page shows the real system prompt", async ({ page }) => {
    await page.goto("/agents/store-manager");
    await expect(page.locator("main").getByTestId("system-prompt")).toContainText("управляющий магазином");
    const main = page.locator("main");
    await expect(main.getByTestId("launch-store-manager").or(main.getByText("Этому агенту нужен товар")).first()).toBeVisible();
  });
});
