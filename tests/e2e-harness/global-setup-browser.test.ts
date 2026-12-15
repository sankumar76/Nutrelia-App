import type * as PlaywrightTest from "@playwright/test";
import type { FullConfig } from "@playwright/test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// NUT-16 fix-forward: CI runs one e2e job per browser and each job installs only its own browser,
// so `e2e/global-setup.ts` must launch the browser of the job, never a fixed one. A pull request runs
// the Chromium job only, so only this test catches a regression to one hard-coded browser.

const BROWSERS = ["chromium", "firefox", "webkit"] as const;
type Browser = (typeof BROWSERS)[number];

const launches = vi.hoisted(() => ({
  chromium: vi.fn(),
  firefox: vi.fn(),
  webkit: vi.fn(),
}));

// Only the three browser types are replaced, so playwright.config.ts still gets the real
// `defineConfig` and `devices`. Each launch fails on purpose: the test only asks which one ran.
vi.mock("@playwright/test", async (importOriginal) => ({
  ...(await importOriginal<typeof PlaywrightTest>()),
  chromium: { launch: launches.chromium },
  firefox: { launch: launches.firefox },
  webkit: { launch: launches.webkit },
}));

const NOT_INSTALLED = "browserType.launch: Executable doesn't exist";

/** The part of FullConfig that global setup reads, with the cast in one place. */
function configWith(defaultBrowserType: Browser | undefined): FullConfig {
  const use = { baseURL: "http://localhost:3100", defaultBrowserType };
  // The real FullConfig has dozens of fields global setup never reads.
  return { projects: [{ name: "job", use }] } as unknown as FullConfig;
}

async function runSetup(config: FullConfig): Promise<void> {
  const { default: globalSetup } = await import("../../e2e/global-setup");
  await globalSetup(config);
}

/** The config Playwright resolves for a job (E2E_BROWSER / E2E_ALL_BROWSERS as CI sets them). */
async function projectNamesFor(env: Record<string, string>): Promise<string[]> {
  vi.resetModules();
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  const { default: config } = await import("../../playwright.config");
  return (config.projects ?? []).map(({ name }) => name ?? "");
}

beforeEach(() => {
  for (const launch of Object.values(launches)) launch.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("global setup launches the browser of the job", () => {
  it.each(BROWSERS)("%s job: launches only its own browser", async (browser) => {
    for (const other of BROWSERS) {
      // The job installed only its own browser; any other launch fails as it does on the runner.
      launches[other].mockRejectedValue(new Error(other === browser ? "reached" : NOT_INSTALLED));
    }
    await expect(runSetup(configWith(browser))).rejects.toThrow("reached");
    for (const other of BROWSERS) {
      expect(launches[other]).toHaveBeenCalledTimes(other === browser ? 1 : 0);
    }
  });

  it("falls back to Chromium when the project names no browser", async () => {
    launches.chromium.mockRejectedValue(new Error("reached"));
    await expect(runSetup(configWith(undefined))).rejects.toThrow("reached");
    expect(launches.firefox).not.toHaveBeenCalled();
    expect(launches.webkit).not.toHaveBeenCalled();
  });
});

describe("the first project of the config is the browser the job installed", () => {
  it.each(BROWSERS)("E2E_BROWSER=%s leaves exactly that project, first", async (browser) => {
    expect(await projectNamesFor({ E2E_ALL_BROWSERS: "true", E2E_BROWSER: browser })).toEqual([
      browser,
    ]);
  });

  it("a local run of every project starts with Chromium, as before", async () => {
    expect(await projectNamesFor({ E2E_ALL_BROWSERS: "true", E2E_BROWSER: "" })).toEqual([
      "chromium",
      "firefox",
      "webkit",
    ]);
  });
});
