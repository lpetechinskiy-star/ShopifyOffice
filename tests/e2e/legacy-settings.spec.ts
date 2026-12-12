import { expect, test } from "@playwright/test";
import Database from "better-sqlite3";
import { BROKEN_SETTINGS, LEGACY_SETTINGS } from "../support/legacy-settings";

/**
 * A database saved before Gemini (and one with broken rows) must still open
 * the settings page: new fields get defaults, nothing takes the page down.
 */
const FILE = "data/test/e2e.db";

/** Writes the rows straight into the e2e database; returns an undo. */
function withRows(rows: Record<string, string>) {
  const db = new Database(FILE);
  type Row = { key: string; value: string; updatedAt: string };
  const saved = db
    .prepare("SELECT key, value, updatedAt FROM Setting")
    .all() as Row[];
  const put = db.prepare(
    "INSERT OR REPLACE INTO Setting (key, value, updatedAt) VALUES (?, ?, ?)",
  );
  const now = new Date().toISOString();
  for (const [k, v] of Object.entries(rows)) put.run(k, v, now);
  db.close();
  return () => {
    const d = new Database(FILE);
    d.prepare(
      `DELETE FROM Setting WHERE key IN (${Object.keys(rows)
        .map(() => "?")
        .join(",")})`,
    ).run(...Object.keys(rows));
    const back = d.prepare(
      "INSERT OR REPLACE INTO Setting (key, value, updatedAt) VALUES (?, ?, ?)",
    );
    for (const r of saved) back.run(r.key, r.value, r.updatedAt);
    d.close();
  };
}

for (const [name, rows] of [
  ["до Gemini", LEGACY_SETTINGS],
  ["с битыми строками", BROKEN_SETTINGS],
] as const) {
  test(`старая база (${name}) → /settings открывается`, async ({ page }) => {
    const restore = withRows(rows);
    try {
      await page.goto("/settings");
      await expect(
        page.getByRole("heading", { name: "Модель ИИ" }),
      ).toBeVisible();
      await expect(
        page.getByText("Не удалось отобразить страницу"),
      ).toHaveCount(0);
      await expect(page.getByTestId("block-error")).toHaveCount(0);
      await expect(page.getByTestId("field-provider")).toBeVisible();
      await expect(page.getByTestId("gemini-key-input")).toBeVisible();
    } finally {
      restore();
    }
  });
}
