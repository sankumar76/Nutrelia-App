import { describe, expect, it } from "vitest";
import {
  asArray,
  asRecord,
  asString,
  filesUnder,
  readJson,
  readText,
  readYaml,
} from "../support/files";

// Static checks for the NUT-12 wiring that no runtime test can see: region, pooled versus
// unpooled connections, CI services and the compose file.
const read = readText;
const json = readJson;
const yaml = readYaml;
const record = asRecord;
/** Source without comment-only lines, so prose that names a variable is not a use of it. */
function code(path: string): string {
  return read(path)
    .split(/\r?\n/)
    .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
    .join("\n");
}

describe("AC-8: region and connections", () => {
  it("AC-8 vercel.json pins the function region to sin1 and overrides nothing else", () => {
    expect(json("vercel.json")).toEqual({ regions: ["sin1"] });
  });

  it("AC-8 the runtime client uses the pooled DATABASE_URL through the pg adapter, never the unpooled one", () => {
    const db = code("src/server/db.ts");
    expect(read("src/server/db.ts").split(/\r?\n/)[0]).toBe('import "server-only";');
    expect(db).toContain('from "@prisma/adapter-pg"');
    expect(db).toContain("getEnv().DATABASE_URL,");
    expect(db).not.toContain("DATABASE_URL_UNPOOLED");
  });

  it("AC-8 migrations and the seed use DATABASE_URL_UNPOOLED, never the pooled URL", () => {
    for (const path of ["prisma.config.ts", "prisma/seed/index.ts"]) {
      const source = code(path);
      expect(source, path).toContain("DATABASE_URL_UNPOOLED");
      expect(source, path).not.toMatch(/\bDATABASE_URL\b(?!_)/);
    }
  });

  it("AC-8 the pooled variable is read only by the runtime path and the env contract", () => {
    const files = [...filesUnder("src"), ...filesUnder("prisma"), ...filesUnder("scripts")].filter(
      (path) => /\.tsx?$/.test(path) && !path.includes("generated") && !/\.test\.tsx?$/.test(path),
    );
    const readers = files.filter((path) => /\bDATABASE_URL\b(?!_)/.test(code(path)));
    expect(readers.sort()).toEqual(["src/server/config/env-schema.ts", "src/server/db.ts"].sort());
  });

  it("AC-8 runtime packages are production dependencies, not only dev dependencies", () => {
    const dependencies = record(json("package.json")["dependencies"]);
    expect(dependencies).toHaveProperty("@prisma/adapter-pg");
    expect(dependencies).toHaveProperty("@prisma/client");
  });

  it("coding standards section 10: no unparameterised raw SQL outside the test helpers", () => {
    // Built from parts so this file does not match its own search. `Prisma.raw` is the one way to
    // put unparameterised text into `Prisma.sql`, so it is forbidden along with the Unsafe calls.
    const forbidden = ["$query" + "RawUnsafe", "$execute" + "RawUnsafe", "Prisma." + "raw("];
    // Test code that quotes identifiers it generated itself (random hex database and role names).
    const allowed = new Set([
      "tests/integration/setup.ts",
      "tests/acceptance/nut-12/ac1-migrations.test.ts",
      "e2e/nut-12-ac6-health.spec.ts",
    ]);
    const files = ["src", "prisma", "scripts", "tests", "e2e"]
      .flatMap(filesUnder)
      .filter((path) => /\.tsx?$/.test(path) && !path.includes("generated") && !allowed.has(path));
    const hits = files.filter((path) => forbidden.some((word) => read(path).includes(word)));
    expect(hits).toEqual([]);
  });

  it("the raw SQL allow-list names real files, so a rename cannot silently widen it", () => {
    for (const path of [
      "tests/integration/setup.ts",
      "tests/acceptance/nut-12/ac1-migrations.test.ts",
      "e2e/nut-12-ac6-health.spec.ts",
    ]) {
      expect(read(path).length, path).toBeGreaterThan(0);
    }
  });
});

describe("AC-3 / AC-4: the vercel-build script is wired once and guarded", () => {
  const scripts = record(record(json("package.json"))["scripts"]);

  it("AC-3 vercel-build runs scripts/vercel-build.ts; build is unchanged", () => {
    expect(scripts["vercel-build"]).toBe("node scripts/vercel-build.ts");
    expect(scripts["build"]).toBe("prisma generate && next build");
  });

  it("the Prisma client is generated at install, so a clean checkout can seed and build (DEF-002)", () => {
    expect(scripts["postinstall"]).toBe("prisma generate");
  });

  it("AC-4 no other script migrates or seeds from a build or install hook", () => {
    for (const hook of ["build", "postinstall", "prebuild", "postbuild", "prepare", "install"]) {
      const script = scripts[hook];
      expect(typeof script === "string" ? script : "", hook).not.toMatch(/migrate deploy|db seed/);
    }
  });

  it("AC-3 vercel.json does not override the build command", () => {
    const config = json("vercel.json");
    for (const key of ["buildCommand", "installCommand", "outputDirectory", "env"]) {
      expect(config).not.toHaveProperty(key);
    }
  });

  it("the seed command is configured where Prisma 7 reads it", () => {
    expect(read("prisma.config.ts")).toContain('seed: "node prisma/seed/index.ts"');
  });
});

/** PostgreSQL 17 pinned by digest (SEC-04): a re-tagged image cannot reach CI or a laptop. */
const POSTGRES_IMAGE = /^postgres:17@sha256:[0-9a-f]{64}$/;

describe("AC-2 / AC-5: CI services, drift check and e2e preparation", () => {
  const workflow = yaml(".github/workflows/ci.yml");
  const jobs = record(workflow["jobs"]);

  function steps(job: string): Record<string, unknown>[] {
    return asArray(record(jobs[job])["steps"]).map(record);
  }
  function commands(job: string): string[] {
    return steps(job).flatMap((step) => (typeof step["run"] === "string" ? [step["run"]] : []));
  }

  it.each(["quality", "e2e"])(
    "AC-1 the %s job has a Postgres 17 service container with a health check",
    (job) => {
      const postgres = record(record(record(jobs[job])["services"])["postgres"]);
      expect(asString(postgres["image"])).toMatch(POSTGRES_IMAGE);
      expect(String(postgres["options"])).toContain("--health-cmd");
      expect(postgres["ports"]).toEqual(["5432:5432"]);
    },
  );

  it("AC-2 the drift check runs after tsc and before the tests, and cannot soft-fail", () => {
    const order = commands("quality");
    const tsc = order.indexOf("npx tsc --noEmit");
    const drift = order.indexOf("npm run db:drift");
    expect(drift).toBeGreaterThan(tsc);
    expect(drift).toBeLessThan(order.indexOf("npm test"));
    const text = read(".github/workflows/ci.yml");
    expect(text).not.toMatch(/continue-on-error|\|\|\s*true|exit 0/);
  });

  it("AC-2 the shadow database is a separate database from the target", () => {
    const env = record(workflow["env"]);
    const target = new URL(asString(env["DATABASE_URL_UNPOOLED"]));
    const shadow = new URL(asString(env["SHADOW_DATABASE_URL"]));
    expect(shadow.pathname).not.toBe(target.pathname);
    expect(commands("quality").some((c) => c.includes("CREATE DATABASE nutrelia_shadow"))).toBe(
      true,
    );
  });

  it("AC-5 the e2e job runs the real preview chain (migrate, seed, build) before Playwright starts the app", () => {
    const order = commands("e2e");
    const chain = order.indexOf("npm run vercel-build");
    expect(chain).toBeGreaterThanOrEqual(0);
    const playwright = order.indexOf('npm run test:e2e -- --shard="$E2E_SHARD"');
    expect(playwright).toBeGreaterThanOrEqual(0);
    expect(chain).toBeLessThan(playwright);
    // The chain replaces the hand-written copy of it, so the two cannot drift apart.
    expect(
      order.filter((command) => /prisma (migrate|db seed)|npm run build/.test(command)),
    ).toEqual([]);
  });

  it("every install runs lifecycle scripts, and CI has no separate generate step (DEF-002 regression guard)", () => {
    const text = read(".github/workflows/ci.yml");
    expect(text).not.toContain("--ignore-scripts");
    for (const job of ["quality", "e2e"]) {
      expect(commands(job), job).not.toContain("npx prisma generate");
    }
  });

  it("the database password is set on the one step that needs it, not for every job", () => {
    expect(record(workflow["env"])).not.toHaveProperty("PGPASSWORD");
    const withPassword = steps("quality").filter(
      (step) => "PGPASSWORD" in record(step["env"] ?? {}),
    );
    expect(withPassword.map((step) => step["name"])).toEqual(["Create shadow database"]);
  });

  it("CI holds placeholder credentials for its own container only", () => {
    const env = record(workflow["env"]);
    for (const name of ["DATABASE_URL", "DATABASE_URL_UNPOOLED", "SHADOW_DATABASE_URL"]) {
      expect(asString(env[name]), name).toContain("@localhost:5432/");
    }
    expect(read(".github/workflows/ci.yml")).not.toMatch(/secrets\.(?!GITHUB_TOKEN\b)/);
  });

  it("both Postgres service containers use the same image digest as the compose file", () => {
    const images = ["quality", "e2e"].map((job) =>
      asString(record(record(record(jobs[job])["services"])["postgres"])["image"]),
    );
    const compose = record(record(yaml("docker-compose.yml")["services"])["db"]);
    expect(new Set([...images, asString(compose["image"])]).size).toBe(1);
  });

  it("Semgrep also scans the migration, seed and build scripts", () => {
    const semgrep =
      commands("security").find((c) => c.includes("semgrep") && c.includes(" scan ")) ?? "";
    expect(semgrep).toMatch(/\bscripts\b/);
    expect(semgrep).toMatch(/\bprisma\b/);
  });
});

describe("AC-1: docker-compose.yml (local database)", () => {
  const compose = yaml("docker-compose.yml");
  const db = record(record(compose["services"])["db"]);

  it("pins PostgreSQL 17, waits on pg_isready and keeps data in a named volume", () => {
    expect(asString(db["image"])).toMatch(POSTGRES_IMAGE);
    expect(String(record(db["healthcheck"])["test"])).toContain("pg_isready");
    expect(compose["volumes"]).toHaveProperty("nutrelia-db-data");
  });

  it("binds a host port on loopback only, other than the 55460 used by another project", () => {
    const ports = asArray(db["ports"]).map(asString);
    expect(ports).toHaveLength(1);
    expect(ports[0]).toMatch(/^127\.0\.0\.1:\d+:5432$/);
    expect(ports[0]).not.toContain("55460");
  });

  it("agrees with the local URL the harness and Playwright default to", () => {
    const environment = record(db["environment"]);
    const user = asString(environment["POSTGRES_USER"]);
    const password = asString(environment["POSTGRES_PASSWORD"]);
    const database = asString(environment["POSTGRES_DB"]);
    const url = `postgresql://${user}:${password}@localhost:55432/${database}`;
    expect(read("tests/integration/setup.ts")).toContain(url);
    // One constant for every Playwright helper (NUT-13 STD-04): the config and the specs import it.
    expect(read("e2e/support/local-database.ts")).toContain(url);
    expect(read("playwright.config.ts")).toContain('from "./e2e/support/local-database"');
  });
});

describe("env names stay names only and never point at a hosted database", () => {
  it(".env.example lists both database URLs and no hosted host", () => {
    const text = read(".env.example");
    expect(text).toMatch(/^DATABASE_URL=$/m);
    expect(text).toMatch(/^DATABASE_URL_UNPOOLED=$/m);
    expect(text).not.toMatch(/neon\.tech|postgres(ql)?:\/\//);
  });
});
