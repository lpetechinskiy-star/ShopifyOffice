import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { BROKEN_SETTINGS, LEGACY_SETTINGS } from "../support/legacy-settings";

/** An old database must read with defaults for new fields, never throw. */
let m: {
  db: typeof import("@/lib/db").db;
  settings: typeof import("@/server/settings");
};

beforeAll(async () => {
  m = {
    db: (await import("@/lib/db")).db,
    settings: await import("@/server/settings"),
  };
});

async function store(rows: Record<string, string>) {
  for (const [key, value] of Object.entries(rows))
    await m.db.setting.upsert({
      where: { key },
      create: { key, value },
      update: { value },
    });
}

beforeEach(async () => {
  await m.db.setting.deleteMany({
    where: { key: { in: Object.keys(LEGACY_SETTINGS) } },
  });
});

describe("settings from an older database", () => {
  it("adds the new Gemini fields to a pre-Gemini ai row", async () => {
    await store(LEGACY_SETTINGS);
    const s = await m.settings.getAllSettings();
    expect(s.ai.provider).toBe("gemini");
    expect(s.ai.geminiModel).toBeTruthy();
    expect(s.ai.temperature).toBe(0.3);
    expect(s.finance.taxPercent).toBe(5);
    expect(s.worker.maxConcurrentTasks).toBe(2);
  });

  it("keeps valid fields and defaults invalid ones in every group", async () => {
    await store(BROKEN_SETTINGS);
    const s = await m.settings.getAllSettings();
    expect(s.ai.provider).toBe("gemini");
    expect(s.ai.model).toBe("qwen2.5:7b");
    expect(s.ai.temperature).toBe(0.4);
    expect(s.ai.timeoutSec).toBe(180);
    expect(s.ai).not.toHaveProperty("extra");
    expect(s.worker.maxConcurrentTasks).toBe(2);
    expect(s.browser.enabled).toBe(true);
    expect(s.browser.headless).toBe(true);
    expect(s.browser.maxConcurrentPages).toBe(3);
    expect(s.search.maxResults).toBe(5);
    expect(s.finance.taxPercent).toBe(7);
    expect(s.finance.paymentFeePercent).toBeNull();
  });

  it("saves over an old row", async () => {
    await store(LEGACY_SETTINGS);
    const saved = await m.settings.saveSettings("ai", { provider: "ollama" });
    expect(saved).toMatchObject({ provider: "ollama", temperature: 0.3 });
  });
});
