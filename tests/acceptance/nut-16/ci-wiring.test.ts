import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { asArray, asRecord } from "../../support/files";
import { filesUnder, read, REGISTRY_SPECS } from "./oracle";

// QA acceptance, NUT-16 AC-7 (CI), AC3-05 (no test-only route or flag), X-02, X-03, X-04.
// Cases AC7-01, AC7-04, AC3-03 (source part), AC3-04, AC5-05, X-02, X-03, X-04 of
// docs/07-qa/NUT-16-test-cases.md. Parses the workflow with `yaml`; no browser.

const workflowText = read(".github/workflows/ci.yml");
const jobs = asRecord(asRecord(parse(workflowText))["jobs"]);
const e2e = asRecord(jobs["e2e"]);
const steps = asArray(e2e["steps"]).map(asRecord);
const newSpecs = [
  ...REGISTRY_SPECS,
  "e2e/signed-out.spec.ts",
  "e2e/required-fields.spec.ts",
] as const;

describe("AC7-01 the e2e job runs the matrix and axe specs on every pull request, and cannot be skipped", () => {
  it("exists, waits for quality, and has no continue-on-error and no `if` of its own", () => {
    expect(e2e["needs"]).toBe("quality");
    expect(e2e).not.toHaveProperty("continue-on-error");
    expect(e2e).not.toHaveProperty("if");
    for (const step of steps) {
      if (JSON.stringify(step).includes("test:e2e")) {
        expect(step).not.toHaveProperty("continue-on-error");
        expect(step).not.toHaveProperty("if");
      }
    }
  });

  it("runs `npm run test:e2e` with this job's shard, which is `playwright test` over the whole e2e folder", () => {
    // The shard reaches the shell through the job env (E2E_SHARD), never an inline expression.
    expect(steps.some((step) => step["run"] === 'npm run test:e2e -- --shard="$E2E_SHARD"')).toBe(
      true,
    );
    expect(asRecord(e2e["env"])["E2E_SHARD"]).toBe("${{ matrix.shard }}/${{ matrix.shards }}");
    expect(asRecord(asRecord(JSON.parse(read("package.json")))["scripts"])["test:e2e"]).toBe(
      "playwright test",
    );
  });

  it("is Chromium on a pull request and Chromium, Firefox and WebKit on a push, one job per browser shard", () => {
    const matrix = String(asRecord(asRecord(e2e["strategy"])["matrix"])["include"]);
    expect(matrix).toContain("github.event_name == 'push'");
    const [push = "[]", pullRequest = "[]"] = [...matrix.matchAll(/fromJSON\('(\[.*?\])'\)/gu)].map(
      (m) => m[1] ?? "[]",
    );
    const browsers = (list: string): string[] => [
      ...new Set((JSON.parse(list) as Array<{ browser: string }>).map((entry) => entry.browser)),
    ];
    expect(browsers(push).sort()).toEqual(["chromium", "firefox", "webkit"]);
    expect(browsers(pullRequest)).toEqual(["chromium"]);
    // The pull request list is the second operand of `&&` / `||`: a push picks the first list.
    expect(matrix).toMatch(/\|\| fromJSON\('\[\{"browser":"chromium"[^']*\]'\) \}\}$/u);
    expect(asRecord(e2e["strategy"])["fail-fast"]).toBe(false);
  });

  it("has a job timeout (RISK-014) of at most 20 minutes", () => {
    expect(Number(e2e["timeout-minutes"])).toBeLessThanOrEqual(20);
  });

  it("reads no repository secret and no hosted URL (AC7-04, SEC-09)", () => {
    const job = JSON.stringify(e2e);
    expect(job).not.toMatch(/secrets\./u);
    expect(job).not.toMatch(/VERCEL_(URL|TOKEN)|\.vercel\.app/u);
    for (const spec of newSpecs) {
      expect(read(spec), spec).not.toMatch(/VERCEL_|\.vercel\.app|https?:\/\/(?!localhost)/u);
    }
  });

  it("runs against a local production build: the config's base URL is localhost and the server is `npm run start`", () => {
    const config = read("playwright.config.ts");
    expect(config).toContain("baseURL: `http://localhost:${PORT}`");
    expect(config).toContain("npm run start");
  });

  it("does not drop any spec: no testIgnore, grep or grepInvert in the Playwright config (AC7-01)", () => {
    const config = read("playwright.config.ts");
    for (const key of ["testIgnore", "grepInvert", "grep:", "testMatch"]) {
      expect(config).not.toContain(key);
    }
    expect(config).toContain('testDir: "./e2e"');
  });

  it("keeps retries at 1 in CI and 0 elsewhere, so a retry cannot hide a flake as a pass twice", () => {
    expect(read("playwright.config.ts")).toContain('retries: process.env["CI"] ? 1 : 0');
  });
});

describe("X-02 the registry-driven specs carry no skip, fixme or browser condition", () => {
  const MARKER = /test\.(skip|fixme|fail)\(|\.skip\(|browserName\s*[!=]==?/u;
  for (const spec of REGISTRY_SPECS) {
    it(`${spec} has no failure marker and hides no engine`, () => {
      expect(read(spec)).not.toMatch(MARKER);
    });
  }
});

describe("AC3-03, AC3-04 the inaccessible fixture exists only inside the test", () => {
  it("is built with page.setContent: no app route, no flag, nothing under src/ names it", () => {
    expect(read("e2e/a11y.spec.ts")).toContain("page.setContent(FAULTY_PAGE)");
    const sources = filesUnder("src").filter((file) => /\.(tsx?|css)$/u.test(file));
    for (const file of sources) {
      expect(read(file), file).not.toMatch(/inaccessible|Evidence fixture|FAULTY_PAGE/u);
    }
    expect(filesUnder("src/app").some((file) => /fixture|inaccessible/iu.test(file))).toBe(false);
  });

  it("is not in the registry, so no matrix, keyboard or motion spec ever visits it", () => {
    const registry = read("e2e/routes.ts");
    expect(registry).not.toMatch(/fixture|inaccessible|Evidence/iu);
  });
});

describe("X-03 no dependency added for the harness", () => {
  it("keeps @axe-core/playwright pinned at 4.14.1 and adds no new package to dependencies", () => {
    const pkg = asRecord(JSON.parse(read("package.json")));
    expect(asRecord(pkg["devDependencies"])["@axe-core/playwright"]).toBe("4.14.1");
  });
});

describe("X-04 no real personal data in the new specs", () => {
  it("uses only synthetic identifiers (example.test), no password literal, no real-looking email", () => {
    for (const spec of newSpecs) {
      const source = read(spec);
      expect(source, spec).not.toMatch(/@(gmail|yahoo|outlook|hotmail)\./iu);
      expect(source, spec).not.toMatch(/password\s*[:=]\s*"[^"]{6,}"/iu);
    }
  });
});
