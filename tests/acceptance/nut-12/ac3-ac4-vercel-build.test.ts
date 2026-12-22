import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Prisma } from "../../../src/generated/prisma/client";
import { shouldRunBuild } from "../../../scripts/vercel-build";
import {
  TEST_AUTH_SECRET,
  TEST_DEV_PAGES_KEY,
  TEST_RATE_LIMIT_SECRET,
} from "../../support/auth-secret";
import {
  ROOT,
  SENTINEL,
  createDatabase,
  createMigratedDatabase,
  migrateDeploy,
  runPrisma,
  runSeed,
  sessionCount,
  trackedFiles,
  type TestDatabase,
} from "./helpers";

// AC-3 and AC-4 (QA design AC3-xx, AC4-xx). The real script is run as a child process against real
// databases; it is only ever driven to a failure before `next build`, so these tests never replace
// the built app. The one full chain (including next build) is run once by hand, see the report.

type Environment = Record<string, string>;

function runBuildScript(env: Environment) {
  return spawnSync(process.execPath, ["scripts/vercel-build.ts"], {
    cwd: ROOT,
    encoding: "utf8",
    // Minimal environment: nothing from the developer's shell or .env can change the result.
    env: { NODE_ENV: "test", PATH: process.env["PATH"] ?? "", ...env },
  });
}

function validEnv(database: TestDatabase, extra: Environment = {}): Environment {
  return {
    VERCEL_ENV: "preview",
    APP_ENV: "preview",
    EMAIL_TRANSPORT: "outbox",
    DATABASE_URL: database.url,
    DATABASE_URL_UNPOOLED: database.url,
    BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
    RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
    DEV_PAGES_KEY: TEST_DEV_PAGES_KEY,
    ...extra,
  };
}

async function touched(database: TestDatabase): Promise<{ migrations: boolean; trgm: boolean }> {
  const [row] = await database.db.$queryRaw<{ migrations: boolean; trgm: boolean }[]>(Prisma.sql`
    SELECT to_regclass('public._prisma_migrations') IS NOT NULL AS migrations,
           EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') AS trgm`);
  return row ?? { migrations: true, trgm: true };
}

describe("AC-3 / AC-4: the VERCEL_ENV decision table (shouldRunBuild)", () => {
  // One row per input: [value, runs]. Production in any spelling and every unknown value refuse.
  const table: [string | undefined, boolean][] = [
    ["preview", true],
    ["development", true],
    [undefined, true],
    ["", true],
    ["   ", true],
    [" Preview ", true],
    ["production", false],
    ["Production", false],
    ["PRODUCTION", false],
    [" production", false],
    ["production ", false],
    ["production\n", false],
    ["\tproduction\t", false],
    // AC3-08: unknown values are refused (fail closed), never treated as "not production".
    ["staging", false],
    ["prod", false],
    ["test", false],
    ["preview2", false],
    ["pre view", false],
    ["null", false],
    ["undefined", false],
    ["0", false],
    ["production​", false], // zero-width space: not equal to "production", so unknown
    ["ｐroduction", false], // full-width p
  ];

  it.each(table)("AC3-08 / AC4-04 VERCEL_ENV=%j runs: %s", (value, runs) => {
    const decision = shouldRunBuild(value);
    expect(decision.run).toBe(runs);
    if (!decision.run) {
      expect(decision.reason.length).toBeGreaterThan(0);
      expect(decision.reason).toContain("refuses to run");
      // A refusal never echoes the value it refused.
      if (
        value !== undefined &&
        value.trim() !== "" &&
        value.trim().toLowerCase() !== "production"
      ) {
        expect(decision.reason).not.toContain(value.trim());
      }
    }
  });
});

describe("AC-4: the real script refuses before any migration or seed", () => {
  let database: TestDatabase;
  beforeAll(async () => {
    database = await createDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });

  it.each(["production", "Production", " production", "PRODUCTION\n"])(
    "AC4-02 VERCEL_ENV=%j: exit 1, clear message, database never touched",
    async (value) => {
      const result = runBuildScript(validEnv(database, { VERCEL_ENV: value }));
      expect(result.status).toBe(1);
      expect(result.stderr).toContain("refuses to run when VERCEL_ENV is production");
      expect(result.stdout).not.toContain("prisma");
      // One or two readable lines, no stack and no URL or password.
      expect(result.stderr).not.toMatch(/\n\s+at |postgresql:\/\//);
      expect(result.stderr.trim().split("\n").length).toBeLessThanOrEqual(2);
      expect(await touched(database)).toEqual({ migrations: false, trgm: false });
    },
  );

  it.each(["staging", "prod", "Preview2"])(
    "AC3-08 VERCEL_ENV=%j (unknown): exit 1, database never touched",
    async (value) => {
      const result = runBuildScript(validEnv(database, { VERCEL_ENV: value }));
      expect(result.status).toBe(1);
      expect(result.stderr).toContain("unknown VERCEL_ENV");
      expect(await touched(database)).toEqual({ migrations: false, trgm: false });
    },
  );

  it("AC4-03 the production message comes first when the database variables are also missing", () => {
    const result = runBuildScript({ VERCEL_ENV: "production" });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("VERCEL_ENV is production");
    expect(result.stderr).not.toContain("DATABASE_URL");
  });

  it("AC4-05 no other variable lifts the guard", () => {
    for (const extra of [
      { APP_ENV: "local" },
      { APP_ENV: "preview" },
      { CI: "true" },
      { VERCEL_TARGET_ENV: "preview" },
      { VERCEL: "1" },
    ]) {
      const result = runBuildScript({ ...extra, VERCEL_ENV: "production" });
      expect(result.status, JSON.stringify(extra)).toBe(1);
    }
  });

  it("AC4-07 the only code paths that run migrate or seed are the guarded script, the db:* shortcuts and the CI e2e job", () => {
    const allowed = new Set([
      "package.json", // scripts: vercel-build (guarded), db:deploy and db:seed (manual, local)
      "scripts/vercel-build.ts", // the guarded chain
      ".github/workflows/ci.yml", // e2e job, against its own service container
      "prisma.config.ts", // names the seed command
      "prisma/seed/index.ts", // header comment names the command
      "README.md",
    ]);
    const hits = trackedFiles()
      .filter((path) => !/^(docs|tests|e2e|claude-agent-team-kit|\.claude)\//.test(path))
      .filter((path) => /\.(ts|tsx|mjs|js|json|ya?ml|sh|md|toml)$/.test(path))
      .filter((path) => path !== "package-lock.json")
      .filter((path) =>
        /migrate deploy|db seed|"migrate", "deploy"|"db", "seed"|migrate dev/.test(
          readFileSync(join(ROOT, path), "utf8"),
        ),
      );
    expect(hits.filter((path) => !allowed.has(path))).toEqual([]);

    const scripts = (
      JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as {
        scripts: Record<string, string>;
      }
    ).scripts;
    const migrating = Object.entries(scripts)
      .filter(([, command]) => /migrate|db seed|vercel-build/.test(command))
      .map(([name]) => name)
      .sort();
    expect(migrating).toEqual(["db:deploy", "db:drift", "db:migrate", "db:seed", "vercel-build"]);
  });
});

describe("AC-3: input handling of the real script (stops at the first step, never reaches next build)", () => {
  let database: TestDatabase;
  beforeAll(async () => {
    database = await createDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });

  it.each([
    ["unset", undefined],
    ["empty", ""],
    ["whitespace only", "   "],
  ])(
    "AC3-06 DATABASE_URL_UNPOOLED %s: fails before any step and names the variable",
    async (_label, value) => {
      const env = validEnv(database);
      if (value === undefined) delete env["DATABASE_URL_UNPOOLED"];
      else env["DATABASE_URL_UNPOOLED"] = value;
      const result = runBuildScript(env);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain("DATABASE_URL_UNPOOLED");
      expect(result.stdout).not.toContain("prisma migrate deploy");
      expect(result.stderr).not.toContain(database.url);
      expect(await touched(database)).toEqual({ migrations: false, trgm: false });
    },
  );

  it("AC3-04 migrations use the unpooled URL and never fall back to the pooled one", async () => {
    // Unpooled unreachable, pooled valid: the build must fail at migrate and leave the valid database alone.
    const result = runBuildScript(
      validEnv(database, { DATABASE_URL_UNPOOLED: `postgresql://u:${SENTINEL}@127.0.0.1:1/x` }),
    );
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("prisma migrate deploy");
    expect(result.stdout).not.toContain("prisma db seed");
    expect(result.stdout).not.toContain("next build");
    expect(await touched(database)).toEqual({ migrations: false, trgm: false });

    // Inverse: pooled unreachable, unpooled valid: migrate and seed succeed (the pooled URL is runtime only).
    const migrated = runPrisma(["migrate", "deploy"], {
      DATABASE_URL: `postgresql://u:${SENTINEL}@127.0.0.1:1/x`,
      DATABASE_URL_UNPOOLED: database.url,
    });
    expect(migrated.status, migrated.stderr).toBe(0);
    const seeded = runSeed({
      DATABASE_URL: `postgresql://u:${SENTINEL}@127.0.0.1:1/x`,
      DATABASE_URL_UNPOOLED: database.url,
    });
    expect(seeded.status, seeded.stderr).toBe(0);
  });

  it("AC3-10 no secret reaches the build log, even when every step fails", () => {
    const url = `postgresql://qa_user:${SENTINEL}@127.0.0.1:1/qa_db`;
    const result = runBuildScript({
      VERCEL_ENV: "preview",
      APP_ENV: "preview",
      EMAIL_TRANSPORT: "outbox",
      DATABASE_URL: url,
      DATABASE_URL_UNPOOLED: url,
      BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
      RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
    });
    expect(result.status).toBe(1);
    const log = result.stdout + result.stderr;
    expect(log).not.toContain(SENTINEL);
    expect(log).not.toContain("postgresql://");
    expect(log).not.toContain(url);
  });
});

describe("AC-3: command injection through the database URL", () => {
  const marker = `QA_PWNED_${Math.random().toString(16).slice(2, 10)}`;
  const payloads = [
    `postgresql://u:p@127.0.0.1:1/d;echo pwned>${marker}`,
    `postgresql://u:p@127.0.0.1:1/d\`echo pwned>${marker}\``,
    `postgresql://u:p@127.0.0.1:1/d$(echo pwned>${marker})`,
    `postgresql://u:p@127.0.0.1:1/d&&echo pwned>${marker}`,
    `postgresql://u:p@127.0.0.1:1/d|echo pwned>${marker}`,
    `postgresql://u:p@127.0.0.1:1/d\necho pwned>${marker}`,
  ];

  it.each(payloads.map((payload, index) => [index, payload] as const))(
    "AC3-09 payload %i never runs as a command and creates no file",
    (_index, payload) => {
      const result = runBuildScript({
        VERCEL_ENV: "preview",
        APP_ENV: "preview",
        EMAIL_TRANSPORT: "outbox",
        DATABASE_URL: payload,
        DATABASE_URL_UNPOOLED: payload,
        BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
        RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
      });
      expect(result.status).toBe(1);
      for (const directory of [ROOT, process.cwd(), tmpdir()]) {
        expect(existsSync(join(directory, marker)), directory).toBe(false);
      }
    },
  );

  it("AC3-09 the spawn code never uses a shell", () => {
    const source = readFileSync(join(ROOT, "scripts", "vercel-build.ts"), "utf8");
    expect(source).not.toMatch(/shell\s*:\s*true|\bexec\(|execSync|child_process"\)\.exec\b/);
    expect(source).toContain("spawnSync(process.execPath");
  });
});

describe("AC-3: the seed step closes its connection", () => {
  it("AC3-13 seed returns within seconds and leaves no session behind", async () => {
    const database = await createMigratedDatabase();
    try {
      const started = performance.now();
      const result = runSeed({ DATABASE_URL_UNPOOLED: database.url });
      expect(result.status, result.stderr).toBe(0);
      expect(performance.now() - started).toBeLessThan(15_000);
      expect(await sessionCount(database.name)).toBe(0);
    } finally {
      await database.drop();
    }
  });

  it("AC3-04b the migrate step also ends with no session left on the database", async () => {
    const database = await createDatabase();
    try {
      expect(migrateDeploy(database.url).status).toBe(0);
      expect(await sessionCount(database.name)).toBe(0);
    } finally {
      await database.drop();
    }
  });
});
