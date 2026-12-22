import { defineConfig, devices } from "@playwright/test";
import { AUTH_STATE_PATH } from "./e2e/support/auth";
import { LOCAL_DATABASE_URL } from "./e2e/support/local-database";

const PORT = process.env["E2E_PORT"] ?? "3100";
const allBrowsers = process.env["E2E_ALL_BROWSERS"] === "true";
// CI runs one job per browser and names it here; unset (a developer's machine) runs every project
// that E2E_ALL_BROWSERS selects.
const onlyBrowser = process.env["E2E_BROWSER"];

// Re-exported so e2e/nut-15-app-shell-preview.spec.ts keeps importing it from here; the one copy of the
// URL lives in e2e/support/local-database.ts.
export { LOCAL_DATABASE_URL };

// A value for the server's BETTER_AUTH_SECRET when the shell has none. It is not a secret (it only
// signs cookies of a throwaway test database, on a port that is not exposed); CI sets its own
// generated value. Exported so the specs that start a second server use this one copy.
export const E2E_AUTH_SECRET = "e2e-only-auth-secret-not-a-real-secret-0000";

// The same for RATE_LIMIT_HMAC_SECRET, which keys the throttle rows (NUT-97). Different from the
// auth secret, because the environment refuses two equal values.
export const E2E_RATE_LIMIT_SECRET = "e2e-only-rate-limit-secret-not-a-real-secret-1111";

/**
 * Runs against a production build (`npm run build` first), as CI does. Chromium only unless
 * E2E_ALL_BROWSERS=true (pushes to master).
 */
export default defineConfig({
  testDir: "./e2e",
  // Registers one user through the real form and saves the session for every project.
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env["CI"]),
  retries: process.env["CI"] ? 1 : 0,
  reporter: process.env["CI"] ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    ...[
      { name: "chromium", use: { ...devices["Desktop Chrome"] } },
      ...(allBrowsers
        ? [
            { name: "firefox", use: { ...devices["Desktop Firefox"] } },
            { name: "webkit", use: { ...devices["Desktop Safari"] } },
          ]
        : []),
    ]
      .filter(({ name }) => onlyBrowser === undefined || onlyBrowser === "" || name === onlyBrowser)
      .map(({ name, use }) => ({
        name,
        // Signed in as the user that `e2e/global-setup.ts` registered.
        use: { ...use, storageState: AUTH_STATE_PATH },
      })),
  ],
  webServer: {
    command: `npm run start -- --port ${PORT}`,
    // The liveness route, not "/": it needs no session and no database, so "server ready" never
    // depends on a redirect chain (a guest visiting "/" is sent on to /login).
    url: `http://localhost:${PORT}/api/live`,
    reuseExistingServer: !process.env["CI"],
    timeout: 120_000,
    env: {
      APP_ENV: process.env["APP_ENV"] ?? "ci",
      EMAIL_TRANSPORT: process.env["EMAIL_TRANSPORT"] ?? "outbox",
      DATABASE_URL: process.env["DATABASE_URL"] ?? LOCAL_DATABASE_URL,
      DATABASE_URL_UNPOOLED: process.env["DATABASE_URL_UNPOOLED"] ?? LOCAL_DATABASE_URL,
      BETTER_AUTH_SECRET: process.env["BETTER_AUTH_SECRET"] ?? E2E_AUTH_SECRET,
      RATE_LIMIT_HMAC_SECRET: process.env["RATE_LIMIT_HMAC_SECRET"] ?? E2E_RATE_LIMIT_SECRET,
    },
  },
});
