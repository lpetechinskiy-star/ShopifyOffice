import { expect, test } from "@playwright/test";

/**
 * GitHub Codespaces forwards the port with x-forwarded-host
 * <codespace>-3000.app.github.dev while Origin reads localhost:3000. Server
 * Actions must accept that pair (next.config allowedOrigins) and still refuse
 * a foreign origin.
 */
test("Server Action с x-forwarded-host *.app.github.dev и origin localhost:3000 проходит", async ({ page, request }) => {
  await page.goto("/settings");
  // Capture a real action request (the harmless «Проверить» model test) to replay it.
  const [sent] = await Promise.all([
    page.waitForRequest((r) => r.method() === "POST" && !!r.headers()["next-action"]),
    page.getByTestId("model-test").getByRole("button").click(),
  ]);
  const base = {
    "next-action": sent.headers()["next-action"],
    "content-type": sent.headers()["content-type"] ?? "text/plain;charset=UTF-8",
    accept: "text/x-component",
    "x-forwarded-host": "super-duper-spork-x56jpw7q7967f6g4w-3000.app.github.dev",
    "x-forwarded-proto": "https",
  };
  const replay = (origin: string) =>
    request.fetch(sent.url(), { method: "POST", headers: { ...base, origin }, data: sent.postDataBuffer() ?? "[]" });

  const ok = await replay("http://localhost:3000");
  expect(ok.status()).toBe(200);
  expect(await ok.text()).toContain("Gemini");

  const foreign = await replay("https://evil.example.com");
  expect(foreign.status()).not.toBe(200);
});
