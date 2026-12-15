import { describe, expect, it } from "vitest";
import { asRecord, readText, readYaml } from "../support/files";

// NUT-16 PRF-01: a push to master runs one e2e job per browser, in parallel, so the wall time stays
// that of one browser as the screen registry grows; a pull request runs Chromium only.

const workflow = readYaml(".github/workflows/ci.yml");
const e2e = asRecord(asRecord(workflow["jobs"])["e2e"]);
const strategy = asRecord(e2e["strategy"]);
const env = asRecord(e2e["env"]);

describe("the e2e job runs one browser per job (PRF-01)", () => {
  it("is a matrix on the browser, and one browser failing does not cancel the others", () => {
    expect(strategy["fail-fast"]).toBe(false);
    const browser = asRecord(strategy["matrix"])["browser"];
    expect(typeof browser).toBe("string");
    // Pushes get the three browsers, anything else only Chromium.
    expect(String(browser)).toContain("github.event_name == 'push'");
    expect(String(browser)).toContain('["chromium","firefox","webkit"]');
    expect(String(browser)).toContain('["chromium"]');
  });

  it("tells Playwright which browser this job runs, and names the report after it", () => {
    expect(env["E2E_BROWSER"]).toBe("${{ matrix.browser }}");
    const text = readText(".github/workflows/ci.yml");
    expect(text).toContain("name: playwright-report-${{ matrix.browser }}");
    expect(text).toContain("-${{ matrix.browser }}");
  });

  it("filters the Playwright projects by that browser and by nothing else", () => {
    const config = readText("playwright.config.ts");
    expect(config).toContain('process.env["E2E_BROWSER"]');
    expect(config).toMatch(/name === onlyBrowser/);
  });
});
