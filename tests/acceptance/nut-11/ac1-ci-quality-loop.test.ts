import { describe, expect, it } from "vitest";
import { asArray, asRecord, git, readJson, readText, readYaml, stepsOf } from "./helpers";

const workflow = readYaml(".github/workflows/ci.yml");
const jobs = asRecord(workflow["jobs"]);
/** The PR-template check needs the base branch; shallow CI clones do not have it. */
function isBaseBranchReachable(): boolean {
  try {
    git("rev-parse", "--verify", "origin/master");
    return true;
  } catch {
    return false;
  }
}
const baseBranchReachable = isBaseBranchReachable();

const runCommands = (job: string): string[] =>
  stepsOf(workflow, job).flatMap((step) => (typeof step["run"] === "string" ? [step["run"]] : []));

describe("AC-1: quality loop and security scans are wired into CI", () => {
  it("AC1-02 package scripts use the exact commands from CLAUDE.md", () => {
    const scripts = asRecord(readJson("package.json")["scripts"]);
    expect(scripts["test"]).toBe("vitest run --coverage");
    expect(scripts["test:e2e"]).toBe("playwright test");
    expect(scripts["build"]).toBe("prisma generate && next build");
    // lint = ESLint then the Prettier check (CLAUDE.md section 1)
    expect(scripts["lint"]).toBe("eslint . && prettier --check .");
  });

  it("AC1-05 workflow has the three jobs and runs on pull_request and push to master", () => {
    expect(Object.keys(jobs).sort()).toEqual(["e2e", "quality", "security"]);
    const on = asRecord(workflow["on"]);
    expect(Object.keys(on).sort()).toEqual(["pull_request", "push"]);
    expect(asRecord(on["push"])["branches"]).toEqual(["master"]);
  });

  it("AC1-05 quality job runs the steps in architecture 9.2 order", () => {
    const commands = runCommands("quality");
    const order = [
      // NUT-12 (DEF-002, architecture 9.2 rule 3): `npm ci` runs the `postinstall` hook that
      // generates the Prisma client, so there is no separate generate step. Every run therefore
      // proves that a clean checkout produces the client from the install alone.
      "npm ci",
      "npx prettier --check .",
      "npm run lint",
      "npx tsc --noEmit",
      // Added by STORY-01.02 (NUT-12): the migration drift check sits between tsc and the tests.
      'psql -h localhost -U nutrelia -d nutrelia -c "CREATE DATABASE nutrelia_shadow"',
      "npm run db:drift",
      "npm test",
      "npm run build",
      // Added by STORY-02.01 (NUT-17): the register route must ship the common-password list.
      "node scripts/check-build-trace.ts",
    ];
    expect(commands).toEqual(order);
  });

  it("AC1-05 uses Node 24, a cached npm install where deps are installed, and never `npm install`", () => {
    expect(asRecord(workflow["env"])["NODE_VERSION"]).toBe("24");
    // The security job installs no dependencies (npm audit reads the lockfile), so it carries no
    // npm cache (consolidated B15b / PRF-06). Jobs that run `npm ci` must cache the npm store.
    const cached = new Set(["quality", "e2e"]);
    for (const job of ["quality", "e2e", "security"]) {
      const setupNode = stepsOf(workflow, job).find((step) =>
        String(step["uses"]).startsWith("actions/setup-node@"),
      );
      expect(setupNode, `${job} uses setup-node`).toBeDefined();
      const setupNodeWith = asRecord(setupNode?.["with"]);
      expect(setupNodeWith["node-version"], `${job} node-version`).toBe("${{ env.NODE_VERSION }}");
      if (cached.has(job)) {
        expect(setupNodeWith["cache"], `${job} npm cache`).toBe("npm");
        expect(runCommands(job)).toContain("npm ci");
      } else {
        expect(setupNodeWith["cache"], `${job} has no unused npm cache`).toBeUndefined();
        expect(runCommands(job)).not.toContain("npm ci");
      }
      expect(runCommands(job).some((command) => /^npm install\b/.test(command))).toBe(false);
    }
  });

  it("AC1-05 least privilege: read-only token, no pull_request_target, no Vercel or Neon secret", () => {
    expect(workflow["permissions"]).toEqual({ contents: "read" });
    const text = readText(".github/workflows/ci.yml");
    expect(text).not.toContain("pull_request_target");
    expect(text).not.toMatch(/secrets\.(?!GITHUB_TOKEN\b)/);
    // comments may mention the rule; only active lines count
    const active = text
      .split(/\r?\n/)
      .filter((line) => !line.trim().startsWith("#"))
      .join("\n");
    // NUT-12: the repository's own `vercel-build` script (guard, migrate, seed, build) runs in the
    // e2e job. That is a local npm script against the service container, not the Vercel service.
    expect(active.replaceAll("vercel-build", "")).not.toMatch(/vercel|neon/i);
  });

  it("AC1-05 every third-party action is pinned to a full commit SHA", () => {
    const uses = [...readText(".github/workflows/ci.yml").matchAll(/uses:\s*(\S+)/g)].map(
      (match) => match[1] ?? "",
    );
    expect(uses.length).toBeGreaterThanOrEqual(5);
    for (const reference of uses) expect(reference).toMatch(/@[0-9a-f]{40}$/);
  });

  it("AC1-06 security job runs Gitleaks, npm audit at high and Semgrep, none of them soft-failing", () => {
    const text = readText(".github/workflows/ci.yml");
    const securityJob = asRecord(jobs["security"]);
    const steps = stepsOf(workflow, "security");
    expect(steps.some((step) => String(step["uses"]).startsWith("gitleaks/gitleaks-action@"))).toBe(
      true,
    );
    expect(runCommands("security").some((c) => c.includes("npm audit --audit-level=high"))).toBe(
      true,
    );
    expect(
      runCommands("security").some((c) => c.includes("semgrep") && c.includes("--error")),
    ).toBe(true);
    // The Gitleaks checkout needs full history, otherwise only HEAD is scanned.
    const checkout = steps.find((step) => String(step["uses"]).startsWith("actions/checkout@"));
    expect(asRecord(checkout?.["with"])["fetch-depth"]).toBe(0);
    expect(JSON.stringify(securityJob)).not.toContain("continue-on-error");
    expect(text).not.toMatch(/continue-on-error|\|\|\s*true|exit 0/);
  });

  it("AC1-08 lockfile is committed and Node 24 is required", () => {
    expect(git("ls-files", "package-lock.json")).toBe("package-lock.json");
    expect(asRecord(readJson("package.json")["engines"])["node"]).toBe(">=24");
  });

  it("AC1-08 versions are exact (no ^ or ~ ranges) so installs are reproducible", () => {
    const pkg = readJson("package.json");
    for (const section of ["dependencies", "devDependencies"]) {
      for (const [name, version] of Object.entries(asRecord(pkg[section]))) {
        expect(version, `${section}.${name}`).toMatch(/^\d+\.\d+\.\d+$/);
      }
    }
  });

  it("AC1-10 Dependabot covers npm weekly and github-actions monthly (B12), with a cooldown (B11)", () => {
    const updates = asArray(readYaml(".github/dependabot.yml")["updates"]).map(asRecord);
    expect(updates.map((update) => update["package-ecosystem"]).sort()).toEqual([
      "github-actions",
      "npm",
    ]);
    const intervals = Object.fromEntries(
      updates.map((update) => [
        String(update["package-ecosystem"]),
        asRecord(update["schedule"])["interval"],
      ]),
    );
    expect(intervals).toEqual({ npm: "weekly", "github-actions": "monthly" });
    for (const update of updates) {
      expect(asRecord(update["cooldown"])["default-days"], "cooldown").toBe(5);
    }
  });

  it("AC1-12 tsconfig is strict, with the two extra strict flags from coding-standards 10", () => {
    const options = asRecord(readJson("tsconfig.json")["compilerOptions"]);
    expect(options["strict"]).toBe(true);
    expect(options["noUncheckedIndexedAccess"]).toBe(true);
    expect(options["exactOptionalPropertyTypes"]).toBe(true);
  });

  it("AC1-12 .gitignore covers build output and licence-restricted data, and allows .env.example", () => {
    const lines = readText(".gitignore")
      .split(/\r?\n/)
      .map((line) => line.trim());
    for (const entry of [
      "node_modules",
      ".next",
      "coverage",
      "playwright-report",
      "data/reference/incoming/",
      "!.env.example",
      ".env",
      ".env.*",
    ]) {
      expect(lines, entry).toContain(entry);
    }
  });

  it.skipIf(!baseBranchReachable)(
    "AC1-12 the PR template is untouched by the story (Dev Context: do not change it)",
    () => {
      expect(git("diff", "origin/master", "--", ".github/pull_request_template.md")).toBe("");
    },
  );

  it("AC1-12 README documents the commands and the layout", () => {
    const readme = readText("README.md");
    for (const command of ["npm run lint", "npm test", "npm run build", "npm run test:e2e"]) {
      expect(readme).toContain(command);
    }
    expect(readme).toContain("src/proxy.ts");
    expect(readme).toContain("src/lib");
  });
});

describe("AC-2: docs-only changes are skipped and newer pushes cancel older runs", () => {
  const on = asRecord(workflow["on"]);

  it("AC2-01 paths-ignore docs/** is set under both pull_request and push", () => {
    expect(asRecord(on["pull_request"])["paths-ignore"]).toEqual(["docs/**"]);
    expect(asRecord(on["push"])["paths-ignore"]).toEqual(["docs/**"]);
  });

  it("AC2-01 only docs/** is ignored (a root README or the workflow itself still triggers CI)", () => {
    const ignored = asArray(asRecord(on["pull_request"])["paths-ignore"]);
    expect(ignored).toHaveLength(1);
    expect(ignored).not.toContain("**.md");
    expect(ignored).not.toContain(".github/**");
  });

  it("AC2-06 concurrency group is per workflow and ref; newer pull-request pushes cancel older runs, master runs never (B15)", () => {
    const concurrency = asRecord(workflow["concurrency"]);
    expect(concurrency["cancel-in-progress"]).toBe("${{ github.event_name == 'pull_request' }}");
    const group = String(concurrency["group"]);
    expect(group).toContain("github.ref");
    expect(group).toContain("github.workflow");
  });
});
