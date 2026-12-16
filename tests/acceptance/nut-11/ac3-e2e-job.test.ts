import { describe, expect, it } from "vitest";
import { asRecord, readText, readYaml, stepsOf } from "./helpers";

const workflow = readYaml(".github/workflows/ci.yml");
const e2eJob = asRecord(asRecord(workflow["jobs"])["e2e"]);
const config = readText("playwright.config.ts");

describe("AC-3: the e2e job runs Playwright against the built app", () => {
  it("AC3-01 e2e needs quality, so a red quality job skips it", () => {
    expect(e2eJob["needs"]).toBe("quality");
  });

  it("AC3-03 the e2e job builds the app, and Playwright starts it with `next start` (not dev)", () => {
    const commands = stepsOf(workflow, "e2e").flatMap((step) =>
      typeof step["run"] === "string" ? [step["run"]] : [],
    );
    // NUT-12: the build is `npm run vercel-build` (guard, migrate, seed, then `next build`), the
    // same chain the preview runs, instead of a bare `npm run build` plus hand-written steps.
    const build = commands.findIndex((command) => command === "npm run vercel-build");
    const run = commands.findIndex(
      (command) => command === 'npm run test:e2e -- --shard="$E2E_SHARD"',
    );
    expect(build).toBeGreaterThanOrEqual(0);
    expect(run).toBeGreaterThan(build);
    expect(config).toMatch(/command:\s*`npm run start /);
    expect(config).not.toContain("next dev");
    expect(config).not.toContain("npm run dev");
  });

  it("AC3-03 the web server is awaited by URL and an existing server is never reused in CI", () => {
    // A path on the server is fine (it must answer below 400: NUT-17 uses /api/live because a guest's
    // "/" ends at /login, a 404 until NUT-18).
    expect(config).toMatch(/url:\s*`http:\/\/localhost:\$\{PORT\}[^`]*`/);
    expect(config).toContain('reuseExistingServer: !process.env["CI"]');
  });

  it("AC3-05 Chromium only on PRs; Firefox and WebKit join only on pushes to master", () => {
    const env = asRecord(e2eJob["env"]);
    expect(String(env["E2E_ALL_BROWSERS"])).toContain("github.event_name == 'push'");
    expect(config).toContain('E2E_ALL_BROWSERS"] === "true"');
    expect(config).toContain('name: "chromium"');
    expect(config).toMatch(/allBrowsers\s*\?/);
  });

  it("AC3-06 the report is uploaded when the job fails", () => {
    const upload = stepsOf(workflow, "e2e").find((step) =>
      String(step["uses"]).startsWith("actions/upload-artifact@"),
    );
    expect(upload?.["if"]).toBe("failure()");
  });

  it("AC3-07 the app gets only placeholder environment values in CI (no real secret)", () => {
    const env = asRecord(workflow["env"]);
    expect(env["APP_ENV"]).toBe("ci");
    expect(env["EMAIL_TRANSPORT"]).toBe("outbox");
    // STORY-01.02 (NUT-12) adds the database URLs; they must point at the job's own service
    // container on localhost, never at a hosted database.
    for (const name of ["DATABASE_URL", "DATABASE_URL_UNPOOLED"]) {
      expect(String(env[name]), name).toContain("@localhost:5432/");
    }
  });

  it("AC3-07 no DATABASE_URL* at workflow, job or step level can point anywhere but this machine", () => {
    // A job or step `env` overrides the workflow-level value, so every level is walked (NUT-12 QLT-04).
    const jobs = Object.keys(asRecord(workflow["jobs"]));
    const maps = [
      workflow["env"],
      ...jobs.flatMap((job) => [
        asRecord(asRecord(workflow["jobs"])[job])["env"],
        ...stepsOf(workflow, job).map((step) => step["env"]),
      ]),
    ]
      .filter((map) => map !== undefined)
      .map(asRecord);
    const local = /^postgres(ql)?:\/\/[^@/]*@(localhost|127\.0\.0\.1)(:\d+)?\//;
    const urls = maps.flatMap((map) =>
      Object.entries(map).filter(([name]) => name.includes("DATABASE_URL")),
    );
    expect(urls.length).toBeGreaterThanOrEqual(3);
    for (const [name, value] of urls) {
      expect(String(value), name).toMatch(local);
    }
  });

  it("AC3-02 the smoke spec reads the app name from en.json instead of duplicating it", () => {
    const spec = readText("e2e/smoke.spec.ts");
    expect(spec).toContain("../src/messages/en.json");
    expect(spec).toContain("messages.App.name");
    expect(spec).toContain("toBe(200)");
  });

  it("AC8-14 the header spec is not excluded from the e2e run (no testMatch, grep or ignore)", () => {
    expect(config).toContain('testDir: "./e2e"');
    expect(config).not.toMatch(/testMatch|testIgnore|grep/);
  });
});
