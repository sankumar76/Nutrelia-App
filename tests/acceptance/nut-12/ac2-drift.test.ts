import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parse } from "yaml";
import {
  ROOT,
  createDatabase,
  createScratchProject,
  readRepoFile,
  type ScratchProject,
  type TestDatabase,
} from "./helpers";

// AC-2 (QA design AC2-01..AC2-10). `prisma migrate diff --exit-code` returns 0 for no difference,
// 2 for a difference and 1 for an error. The negative cases must prove exit 2, otherwise a broken
// command would "fail" for the wrong reason and would also fail on a clean tree.

/** PostgreSQL 17 pinned by digest (NUT-12 SEC-04), the same image in CI and in the compose file. */
const POSTGRES_17_DIGEST = /^postgres:17@sha256:[0-9a-f]{64}$/;

/** Arguments of the drift command exactly as the `db:drift` npm script (and so CI) spells them. */
function driftArguments(schemaPath: string): string[] {
  const scripts = (JSON.parse(readRepoFile("package.json")) as { scripts: Record<string, string> })
    .scripts;
  const tokens = (scripts["db:drift"] ?? "").split(/\s+/);
  expect(tokens.slice(0, 3)).toEqual(["prisma", "migrate", "diff"]);
  const args = tokens.slice(1);
  const target = args.indexOf("--to-schema");
  expect(target).toBeGreaterThan(-1);
  args[target + 1] = schemaPath;
  return args;
}

describe("AC-2: the drift command (as written in package.json and run by CI)", () => {
  let shadow: TestDatabase;
  let scratch: ScratchProject;

  beforeAll(async () => {
    shadow = await createDatabase();
    scratch = createScratchProject();
  });
  afterAll(async () => {
    scratch.dispose();
    await shadow.drop();
  });

  function drift() {
    return scratch.prisma(driftArguments("prisma/schema.prisma"), {
      SHADOW_DATABASE_URL: shadow.url,
    });
  }

  it("AC2-01 a clean tree reports no difference and exits 0", () => {
    const result = drift();
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("No difference detected");
  });

  it("AC2-02 a model without a migration is drift: exit 2 (not 1) and the diff shows the table", () => {
    const schema = readFileSync(resolve(ROOT, "prisma", "schema.prisma"), "utf8");
    scratch.setSchema(`${schema}\nmodel QaProbe {\n  id Int @id\n}\n`);
    const result = drift();
    expect(result.status, result.stderr).toBe(2);
    expect(result.stdout).toContain("Added tables");
    expect(result.stdout).toContain("QaProbe");
  });

  it("AC2-04 the check is not sticky: reverting the schema makes it green again", () => {
    scratch.setSchema(readFileSync(resolve(ROOT, "prisma", "schema.prisma"), "utf8"));
    expect(drift().status).toBe(0);
  });

  it("AC2-05a whitespace and comment-only schema changes are not drift", () => {
    const schema = readFileSync(resolve(ROOT, "prisma", "schema.prisma"), "utf8");
    scratch.setSchema(`// a comment added by QA\n\n${schema}\n\n`);
    const result = drift();
    expect(result.status, result.stderr).toBe(0);
  });

  it("AC2-05b reverse drift: SQL in a migration that the schema does not describe is drift (exit 2)", () => {
    scratch.setSchema(readFileSync(resolve(ROOT, "prisma", "schema.prisma"), "utf8"));
    scratch.addMigration("29991231000000_qa_extra", "CREATE TABLE qa_extra (id int);\n");
    const result = drift();
    expect(result.status, result.stderr).toBe(2);
    expect(result.stdout).toContain("qa_extra");
  });

  it("AC2-09 prisma generate needs no database variable (build and CI generate before any database exists)", () => {
    const fresh = createScratchProject();
    try {
      const result = fresh.prisma(["generate"], {
        DATABASE_URL: "",
        DATABASE_URL_UNPOOLED: "",
        SHADOW_DATABASE_URL: "",
      });
      expect(result.status, result.stderr).toBe(0);
    } finally {
      fresh.dispose();
    }
  });

  it("AC2-09 migrate deploy without DATABASE_URL_UNPOOLED fails clearly instead of using another URL", () => {
    const fresh = createScratchProject();
    try {
      const result = fresh.prisma(["migrate", "deploy"], {
        DATABASE_URL: shadow.url,
        DATABASE_URL_UNPOOLED: "",
      });
      expect(result.status).not.toBe(0);
      expect(result.stdout + result.stderr).not.toContain(shadow.name);
    } finally {
      fresh.dispose();
    }
  });
});

describe("AC-2 / AC-1: the CI workflow wiring (data-driven over every job and step)", () => {
  const workflowText = readRepoFile(".github/workflows/ci.yml");
  const workflow = parse(workflowText) as {
    env: Record<string, string>;
    jobs: Record<
      string,
      {
        needs?: string | string[];
        "continue-on-error"?: unknown;
        services?: Record<string, { image: string }>;
        steps: { name?: string; run?: string; "continue-on-error"?: unknown; uses?: string }[];
      }
    >;
  };

  it("AC2-07 no job or step can soft-fail, and no run command swallows its exit code", () => {
    for (const [name, job] of Object.entries(workflow.jobs)) {
      expect(job["continue-on-error"], `${name} job`).toBeUndefined();
      for (const step of job.steps) {
        expect(
          step["continue-on-error"],
          `${name}: ${step.name ?? step.run ?? step.uses ?? "step"}`,
        ).toBeUndefined();
        expect(step.run ?? "", `${name}: ${step.run ?? ""}`).not.toMatch(
          /\|\|\s*(true|:)|;\s*exit 0|set \+e/,
        );
      }
    }
  });

  it("AC2-07 the drift step is in the quality job between tsc and the tests, and uses the npm script", () => {
    const commands = (workflow.jobs["quality"]?.steps ?? []).map((step) => step.run ?? "");
    const drift = commands.indexOf("npm run db:drift");
    expect(drift).toBeGreaterThan(commands.indexOf("npx tsc --noEmit"));
    expect(drift).toBeLessThan(commands.indexOf("npm test"));
    // The shadow database is created before it is used, and is not the target database.
    const shadowCreate = commands.findIndex((command) =>
      command.includes("CREATE DATABASE nutrelia_shadow"),
    );
    expect(shadowCreate).toBeGreaterThan(-1);
    expect(shadowCreate).toBeLessThan(drift);
    const shadow = new URL(workflow.env["SHADOW_DATABASE_URL"] ?? "");
    expect(shadow.pathname).not.toBe(new URL(workflow.env["DATABASE_URL_UNPOOLED"] ?? "").pathname);
  });

  it("AC2-08 CI holds no secret but the repository token, and every database URL is its own container on localhost", () => {
    const secrets = [...workflowText.matchAll(/secrets\.(\w+)/g)].map((match) => match[1]);
    expect(new Set(secrets)).toEqual(new Set(["GITHUB_TOKEN"]));
    for (const name of ["DATABASE_URL", "DATABASE_URL_UNPOOLED", "SHADOW_DATABASE_URL"]) {
      const url = new URL(workflow.env[name] ?? "");
      expect(url.hostname, name).toBe("localhost");
    }
    expect(workflowText).not.toMatch(/neon\.tech|vercel\.com|-pooler/);
  });

  it("AC2-10 e2e still needs quality, has its own Postgres 17 container and migrates, then seeds, before the app starts", () => {
    const e2e = workflow.jobs["e2e"];
    expect([e2e?.needs].flat()).toContain("quality");
    expect(e2e?.services?.["postgres"]?.image).toMatch(POSTGRES_17_DIGEST);
    const commands = (e2e?.steps ?? []).map((step) => step.run ?? "");
    // Migrate and seed (in that order, see AC3-xx on the script) now run inside `vercel-build`,
    // the real preview chain, which replaced the separate migrate and seed steps (NUT-12 round 1).
    const chain = commands.indexOf("npm run vercel-build");
    const playwright = commands.indexOf('npm run test:e2e -- --shard="$E2E_SHARD"');
    expect(chain).toBeGreaterThan(-1);
    expect(playwright).toBeGreaterThan(chain);
  });

  it("AC1-09 every Postgres service container and the compose file pin the major version 17", () => {
    for (const [name, job] of Object.entries(workflow.jobs)) {
      for (const [service, definition] of Object.entries(job.services ?? {})) {
        expect(definition.image, `${name}.${service}`).toMatch(POSTGRES_17_DIGEST);
      }
    }
    expect(readRepoFile("docker-compose.yml")).toMatch(
      /image:\s*postgres:17@sha256:[0-9a-f]{64}\s*$/m,
    );
  });
});
