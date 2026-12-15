import { describe, expect, it } from "vitest";
import { browsersOf, matrixExpression, matrixLists } from "../support/ci-matrix";
import { asArray, asRecord, readText, readYaml } from "../support/files";

// NUT-16 PRF-01 and NUT-114 PRF-02: the e2e job is one job per browser and shard. A push to master
// runs Chromium (2 shards), WebKit (3) and Firefox (4) in parallel, a pull request runs Chromium
// only (2 shards), so every job stays inside the CI time budget (architecture section 9.2) as the
// screen registry grows.

const workflow = readYaml(".github/workflows/ci.yml");
const e2e = asRecord(asRecord(workflow["jobs"])["e2e"]);
const strategy = asRecord(e2e["strategy"]);
const env = asRecord(e2e["env"]);
const matrix = matrixLists(e2e);

/** The cache key of the Playwright browsers: one cache per engine, shared by its shards. */
const PLAYWRIGHT_CACHE_KEY =
  "playwright-${{ runner.os }}-${{ steps.playwright.outputs.version }}-${{ matrix.browser }}";

describe("the e2e job runs one browser shard per job (PRF-01, PRF-02)", () => {
  it("is a matrix of browser shards, and one job failing does not cancel the others", () => {
    expect(strategy["fail-fast"]).toBe(false);
    // The browser axis is gone: the matrix is an `include` list of { browser, shard, shards }.
    expect(asRecord(strategy["matrix"])).not.toHaveProperty("browser");
    // Pushes get the three browsers, anything else only Chromium.
    expect(matrixExpression(e2e)).toContain("github.event_name == 'push'");
    expect(browsersOf(matrix.push)).toEqual(["chromium", "firefox", "webkit"]);
    expect(browsersOf(matrix.pullRequest)).toEqual(["chromium"]);
  });

  it("gives a pull request at least two Chromium shards, so its jobs stay short", () => {
    expect(matrix.pullRequest.length).toBeGreaterThanOrEqual(2);
    expect(matrix.pullRequest.every((entry) => entry.browser === "chromium")).toBe(true);
  });

  it("gives every browser exactly the shards 1..n, with no duplicate (browser, shard)", () => {
    for (const list of [matrix.push, matrix.pullRequest]) {
      for (const browser of browsersOf(list)) {
        const entries = list.filter((entry) => entry.browser === browser);
        const counts = new Set(entries.map((entry) => entry.shards));
        expect(counts.size, browser).toBe(1);
        const shards = [...counts][0] ?? 0;
        expect(
          entries.map((entry) => entry.shard).sort((a, b) => a - b),
          browser,
        ).toEqual(Array.from({ length: shards }, (_, index) => index + 1));
      }
    }
  });

  it("names each job after its browser and shard", () => {
    expect(e2e["name"]).toBe(
      "e2e (${{ matrix.browser }} ${{ matrix.shard }}/${{ matrix.shards }})",
    );
  });

  it("tells Playwright which browser and shard this job runs, and names the report after both", () => {
    expect(env["E2E_BROWSER"]).toBe("${{ matrix.browser }}");
    expect(env["E2E_SHARD"]).toBe("${{ matrix.shard }}/${{ matrix.shards }}");
    const text = readText(".github/workflows/ci.yml");
    expect(text).toContain("name: playwright-report-${{ matrix.browser }}-${{ matrix.shard }}");
    expect(text).toContain("-${{ matrix.browser }}");
  });

  it("keeps one Playwright browser cache per engine, with no shard in the key (AC-4)", () => {
    const steps = asArray(e2e["steps"]).map(asRecord);
    const cache = steps.filter((step) => step["id"] === "playwright-cache");
    expect(cache).toHaveLength(1);
    expect(asRecord(cache[0]?.["with"])["key"]).toBe(PLAYWRIGHT_CACHE_KEY);
  });

  it("filters the Playwright projects by that browser and by nothing else", () => {
    const config = readText("playwright.config.ts");
    expect(config).toContain('process.env["E2E_BROWSER"]');
    expect(config).toMatch(/name === onlyBrowser/);
  });
});
