import { defineConfig, devices } from "@playwright/test";

/**
 * UI tests run headless against a production build with its own SQLite file
 * (data/test/e2e.db), so they never touch your real data.
 */
const PORT = 3100;
const DB = "file:./data/test/e2e.db";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    headless: true,
    trace: "off",
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: `node -e "require('fs').rmSync('data/test/e2e.db',{force:true})" && npx prisma migrate deploy && npx next start -p ${PORT}`,
    url: `http://127.0.0.1:${PORT}/api/system/status`,
    env: { DATABASE_URL: DB },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
