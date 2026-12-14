import { defineConfig, devices } from "@playwright/test";

// Used only by `.github/workflows/nfr.yml` (C51, architecture section 7): one Chromium run of
// `session.ts` against the server the job started. It is not part of `npm run test:e2e` (the main
// config's testDir matches only *.spec.ts files and skips this folder's `session.ts`). No trace,
// screenshot or video: the page is signed in, and nothing may keep the session cookie.
export default defineConfig({
  testDir: ".",
  testMatch: "session.ts",
  reporter: "line",
  retries: 0,
  use: {
    baseURL: process.env["NFR_BASE_URL"] ?? "http://localhost:3100",
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
