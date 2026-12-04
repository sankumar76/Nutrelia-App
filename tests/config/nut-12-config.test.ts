import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

// Static checks for the NUT-12 wiring that no runtime test can see: region, pooled versus
// unpooled connections, CI services and the compose file.
const ROOT = resolve(import.meta.dirname, "..", "..");

function read(path: string): string {
  return readFileSync(resolve(ROOT, path), "utf8");
}
function json(path: string): Record<string, unknown> {
  return JSON.parse(read(path)) as Record<string, unknown>;
}
function yaml(path: string): Record<string, unknown> {
  return parse(read(path)) as Record<string, unknown>;
}
function record(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("expected an object");
  }
  return value as Record<string, unknown>;
}
/** Source without comment-only lines, so prose that names a variable is not a use of it. */
function code(path: string): string {
  return read(path)
    .split(/\r?\n/)
    .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
    .join("\n");
}
function filesUnder(directory: string): string[] {
  return readdirSync(resolve(ROOT, directory)).flatMap((name) => {
    const path = join(directory, name).replaceAll("\\", "/");
    return statSync(resolve(ROOT, path)).isDirectory() ? filesUnder(path) : [path];
  });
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

  it("coding standards section 10: no unsafe raw SQL anywhere in the repository code", () => {
    // Built from two parts so this file does not match its own search.
    const forbidden = ["$query" + "RawUnsafe", "$execute" + "RawUnsafe"];
    const files = ["src", "prisma", "scripts", "tests"]
      .flatMap(filesUnder)
      .filter((path) => /\.tsx?$/.test(path) && !path.includes("generated"));
    const hits = files.filter((path) => forbidden.some((word) => read(path).includes(word)));
    expect(hits.map((path) => relative(ROOT, resolve(ROOT, path)))).toEqual([]);
  });
});

describe("AC-3 / AC-4: the vercel-build script is wired once and guarded", () => {
  const scripts = record(record(json("package.json"))["scripts"]);

  it("AC-3 vercel-build runs scripts/vercel-build.ts; build is unchanged", () => {
    expect(scripts["vercel-build"]).toBe("node scripts/vercel-build.ts");
    expect(scripts["build"]).toBe("prisma generate && next build");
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

describe("AC-1 / AC-2: the schema holds no models yet", () => {
  it("adds no tables in STORY-01.02 (auth, outbox and profile come with their stories)", () => {
    expect(read("prisma/schema.prisma")).not.toMatch(/^\s*model\s/m);
  });
});

describe("AC-2 / AC-5: CI services, drift check and e2e preparation", () => {
  const workflow = yaml(".github/workflows/ci.yml");
  const jobs = record(workflow["jobs"]);

  function steps(job: string): Record<string, unknown>[] {
    return (record(jobs[job])["steps"] as unknown[]).map(record);
  }
  function commands(job: string): string[] {
    return steps(job).flatMap((step) => (typeof step["run"] === "string" ? [step["run"]] : []));
  }

  it.each(["quality", "e2e"])(
    "AC-1 the %s job has a Postgres 17 service container with a health check",
    (job) => {
      const postgres = record(record(record(jobs[job])["services"])["postgres"]);
      expect(postgres["image"]).toBe("postgres:17");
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
    const target = new URL(String(env["DATABASE_URL_UNPOOLED"]));
    const shadow = new URL(String(env["SHADOW_DATABASE_URL"]));
    expect(shadow.pathname).not.toBe(target.pathname);
    expect(commands("quality").some((c) => c.includes("CREATE DATABASE nutrelia_shadow"))).toBe(
      true,
    );
  });

  it("AC-5 the e2e job migrates and seeds, in that order, before Playwright starts the app", () => {
    const order = commands("e2e");
    const migrate = order.indexOf("npx prisma migrate deploy");
    const seed = order.indexOf("npx prisma db seed");
    expect(migrate).toBeGreaterThanOrEqual(0);
    expect(seed).toBeGreaterThan(migrate);
    expect(seed).toBeLessThan(order.indexOf("npm run test:e2e"));
  });

  it("CI holds placeholder credentials for its own container only", () => {
    const env = record(workflow["env"]);
    for (const name of ["DATABASE_URL", "DATABASE_URL_UNPOOLED", "SHADOW_DATABASE_URL"]) {
      expect(String(env[name]), name).toContain("@localhost:5432/");
    }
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
    expect(db["image"]).toBe("postgres:17");
    expect(String(record(db["healthcheck"])["test"])).toContain("pg_isready");
    expect(compose["volumes"]).toHaveProperty("nutrelia-db-data");
  });

  it("binds a host port on loopback only, other than the 55460 used by another project", () => {
    const ports = db["ports"] as string[];
    expect(ports).toHaveLength(1);
    expect(ports[0]).toMatch(/^127\.0\.0\.1:\d+:5432$/);
    expect(ports[0]).not.toContain("55460");
  });

  it("agrees with the local URL the harness and Playwright default to", () => {
    const environment = record(db["environment"]);
    const url = `postgresql://${String(environment["POSTGRES_USER"])}:${String(environment["POSTGRES_PASSWORD"])}@localhost:55432/${String(environment["POSTGRES_DB"])}`;
    expect(read("tests/integration/setup.ts")).toContain(url);
    expect(read("playwright.config.ts")).toContain(url);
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
