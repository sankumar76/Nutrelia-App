import { defineConfig, devices } from "@playwright/test";
import { LOCAL_DATABASE_URL } from "./e2e/support/local-database";

const PORT = process.env["E2E_PORT"] ?? "3100";
const allBrowsers = process.env["E2E_ALL_BROWSERS"] === "true";

// Re-exported so e2e/nut-15-app-shell-preview.spec.ts keeps importing it from here; the one copy of the
// URL lives in e2e/support/local-database.ts.
export { LOCAL_DATABASE_URL };

/**
 * Runs against a production build (`npm run build` first), as CI does. Chromium only unless
 * E2E_ALL_BROWSERS=true (pushes to master).
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env["CI"]),
  retries: process.env["CI"] ? 1 : 0,
  reporter: process.env["CI"] ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    ...(allBrowsers
      ? [
          { name: "firefox", use: { ...devices["Desktop Firefox"] } },
          { name: "webkit", use: { ...devices["Desktop Safari"] } },
        ]
      : []),
  ],
  webServer: {
    command: `npm run start -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env["CI"],
    timeout: 120_000,
    env: {
      APP_ENV: process.env["APP_ENV"] ?? "ci",
      EMAIL_TRANSPORT: process.env["EMAIL_TRANSPORT"] ?? "outbox",
      DATABASE_URL: process.env["DATABASE_URL"] ?? LOCAL_DATABASE_URL,
      DATABASE_URL_UNPOOLED: process.env["DATABASE_URL_UNPOOLED"] ?? LOCAL_DATABASE_URL,
    },
  },
});
