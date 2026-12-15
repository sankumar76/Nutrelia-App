import { describe, expect, it } from "vitest";
import { asArray, asRecord, readText, readYaml } from "../support/files";

// NUT-16 PRF-01: a push to master runs one e2e job per browser, in parallel, so the wall time stays
// that of one browser as the screen registry grows; a pull request runs Chromium only.

const workflow = readYaml(".github/workflows/ci.yml");
const e2e = asRecord(asRecord(workflow["jobs"])["e2e"]);
const strategy = asRecord(e2e["strategy"]);
const env = asRecord(e2e["env"]);

type MatrixEntry = { browser: string; shard: number; shards: number };

/** Narrows one parsed matrix entry, or throws, so no test casts unvalidated data. */
function asEntry(value: unknown): MatrixEntry {
  const { browser, shard, shards } = asRecord(value);
  if (typeof browser !== "string" || typeof shard !== "number" || typeof shards !== "number") {
    throw new Error("expected a { browser, shard, shards } matrix entry");
  }
  return { browser, shard, shards };
}

/** The two JSON literals of the `include` expression: [push list, pull request list]. */
function matrixLists(): MatrixEntry[][] {
  const include = asRecord(strategy["matrix"])["include"];
  expect(typeof include).toBe("string");
  const literals = [...String(include).matchAll(/fromJSON\('(\[.*?\])'\)/gu)].map((m) => m[1]);
  expect(literals).toHaveLength(2);
  return literals.map((literal) => asArray(JSON.parse(literal ?? "[]")).map(asEntry));
}

describe("the e2e job runs one browser shard per job (PRF-01, PRF-02)", () => {
  it("is a matrix of browser shards, and one job failing does not cancel the others", () => {
    expect(strategy["fail-fast"]).toBe(false);
    // The browser axis is gone: the matrix is an `include` list of { browser, shard, shards }.
    expect(asRecord(strategy["matrix"])).not.toHaveProperty("browser");
    const include = String(asRecord(strategy["matrix"])["include"]);
    // Pushes get the three browsers, anything else only Chromium.
    expect(include).toContain("github.event_name == 'push'");
    const [push, pullRequest] = matrixLists();
    expect([...new Set((push ?? []).map((entry) => entry.browser))].sort()).toEqual([
      "chromium",
      "firefox",
      "webkit",
    ]);
    expect([...new Set((pullRequest ?? []).map((entry) => entry.browser))]).toEqual(["chromium"]);
  });

  it("gives every browser exactly the shards 1..n, with no duplicate (browser, shard)", () => {
    for (const list of matrixLists()) {
      for (const browser of new Set(list.map((entry) => entry.browser))) {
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

  it("tells Playwright which browser and shard this job runs, and names the report after both", () => {
    expect(env["E2E_BROWSER"]).toBe("${{ matrix.browser }}");
    expect(env["E2E_SHARD"]).toBe("${{ matrix.shard }}/${{ matrix.shards }}");
    const text = readText(".github/workflows/ci.yml");
    expect(text).toContain("name: playwright-report-${{ matrix.browser }}-${{ matrix.shard }}");
    expect(text).toContain("-${{ matrix.browser }}");
  });

  it("filters the Playwright projects by that browser and by nothing else", () => {
    const config = readText("playwright.config.ts");
    expect(config).toContain('process.env["E2E_BROWSER"]');
    expect(config).toMatch(/name === onlyBrowser/);
  });
});
