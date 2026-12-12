import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { ROOT, dockerAvailable, readRepoFile, trackedFiles } from "./helpers";

// AC-8 and AC1-15 (QA design AC8-01..AC8-09). Data-driven over the tracked files, so a new file
// that reads a database variable fails here until someone decides which side of the pooled/unpooled
// line it belongs to.

describe("AC-8: vercel.json", () => {
  it("AC8-01 / AC8-02 is committed at the repository root, not ignored, and holds only the region sin1", () => {
    expect(trackedFiles()).toContain("vercel.json");
    const ignored = spawnSync("git", ["check-ignore", "-q", "vercel.json"], { cwd: ROOT });
    expect(ignored.status).toBe(1); // 1 = not ignored
    expect(JSON.parse(readRepoFile("vercel.json"))).toEqual({ regions: ["sin1"] });
  });
});

type Scope = "runtime" | "migration" | "contract" | "test" | "docs";

/** Every tracked file that names a database variable, and the side of the line it is allowed on. */
const UNPOOLED_ALLOWED: Record<string, Scope> = {
  "prisma.config.ts": "migration",
  "prisma/seed/index.ts": "migration",
  "src/server/config/env-schema.ts": "contract",
  ".github/workflows/ci.yml": "migration",
  ".github/workflows/nfr.yml": "migration",
  "playwright.config.ts": "test",
  "README.md": "docs",
  ".env.example": "docs",
  "src/instrumentation.test.ts": "test",
  "src/server/config/env.test.ts": "test",
};
const POOLED_ALLOWED: Record<string, Scope> = {
  "src/server/db.ts": "runtime",
  "src/server/config/env-schema.ts": "contract",
  ".github/workflows/ci.yml": "migration",
  ".github/workflows/nfr.yml": "migration",
  "playwright.config.ts": "test",
  "README.md": "docs",
  ".env.example": "docs",
  "src/instrumentation.test.ts": "test",
  "src/server/config/env.test.ts": "test",
};

/** File text without comment-only lines, so prose that names a variable is not a use of it. */
function code(path: string): string {
  const text = readFileSync(resolve(ROOT, path), "utf8");
  if (path.endsWith(".md")) return text;
  return text
    .split(/\r?\n/)
    .filter((line) => !/^\s*(\/\/|\*|\/\*|#)/.test(line))
    .join("\n");
}

function readersOf(pattern: RegExp): string[] {
  return trackedFiles()
    .filter((path) => !/^(docs|claude-agent-team-kit|\.claude)\//.test(path))
    .filter((path) => !/^(tests|e2e)\//.test(path))
    .filter(
      (path) =>
        path !== "package-lock.json" &&
        /\.(ts|tsx|mjs|js|json|ya?ml|md|example)$|^\.env/.test(path),
    )
    .filter((path) => pattern.test(code(path)))
    .sort();
}

describe("AC-8: pooled versus unpooled, every reader listed", () => {
  it("AC8-04 DATABASE_URL_UNPOOLED is read only by migration, seed, contract, CI and test files", () => {
    const readers = readersOf(/\bDATABASE_URL_UNPOOLED\b/);
    console.info(
      `AC8-04 DATABASE_URL_UNPOOLED readers:\n${readers.map((path) => `  ${path} (${UNPOOLED_ALLOWED[path] ?? "UNLISTED"})`).join("\n")}`,
    );
    expect(readers.filter((path) => !(path in UNPOOLED_ALLOWED))).toEqual([]);
    // The runtime path never names it.
    for (const path of [
      "src/server/db.ts",
      "src/server/health.ts",
      "src/app/api/health/route.ts",
    ]) {
      expect(code(path), path).not.toContain("DATABASE_URL_UNPOOLED");
    }
  });

  it("AC8-04 the bare DATABASE_URL is read only by the runtime client, the contract, CI and test files", () => {
    const readers = readersOf(/\bDATABASE_URL\b(?!_)/);
    console.info(
      `AC8-04 DATABASE_URL readers:\n${readers.map((path) => `  ${path} (${POOLED_ALLOWED[path] ?? "UNLISTED"})`).join("\n")}`,
    );
    expect(readers.filter((path) => !(path in POOLED_ALLOWED))).toEqual([]);
    // Migrations and the seed never read it.
    for (const path of ["prisma.config.ts", "prisma/seed/index.ts", "prisma/seed/preview.ts"]) {
      expect(code(path), path).not.toMatch(/\bDATABASE_URL\b(?!_)/);
    }
  });

  it("AC8-04 prisma.config.ts points the datasource at the unpooled URL", () => {
    expect(readRepoFile("prisma.config.ts")).toMatch(/optionalEnv\("DATABASE_URL_UNPOOLED"\)/);
  });
});

describe("AC-8: dependencies and hosted-database hygiene", () => {
  const manifest = JSON.parse(readRepoFile("package.json")) as {
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
  };

  it("AC8-07 every package the running app imports is a production dependency", () => {
    for (const name of ["@prisma/adapter-pg", "@prisma/client", "zod", "server-only"]) {
      expect(manifest.dependencies, name).toHaveProperty(name);
      expect(manifest.devDependencies, name).not.toHaveProperty(name);
    }
  });

  it("AC8-07 production dependencies are pinned exactly (no ranges)", () => {
    for (const [name, version] of Object.entries(manifest.dependencies)) {
      expect(version, name).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });

  it("SEC-03 nothing tracked outside docs names a hosted database host or a Neon-style credential", () => {
    const offenders = trackedFiles()
      .filter((path) => !/^(docs|claude-agent-team-kit|\.claude)\//.test(path))
      .filter((path) => path !== "package-lock.json" && !/\.(docx|png|ico|svg|woff2?)$/.test(path))
      .filter((path) => !path.startsWith("tests/acceptance/nut-12/"))
      .filter((path) =>
        /neon\.tech|\bnpg_[A-Za-z0-9]{8,}|ep-[a-z]+-[a-z]+-\d+/.test(readRepoFile(path)),
      );
    expect(offenders).toEqual([]);
  });
});

describe("AC1-15: docker-compose.yml (local database)", () => {
  const text = readRepoFile("docker-compose.yml");
  const compose = parse(text) as {
    name: string;
    services: Record<
      string,
      { container_name?: string; ports?: string[]; environment?: Record<string, string> }
    >;
  };
  const db = compose.services["db"];

  it("is project-scoped, loopback-only and cannot be mistaken for another project's database", () => {
    expect(compose.name).toBe("nutrelia");
    expect(db?.container_name).toBe("nutrelia-db");
    expect(db?.ports).toEqual([expect.stringMatching(/^127\.0\.0\.1:(?!55460:)\d+:5432$/)]);
    expect(text).not.toMatch(/0\.0\.0\.0|HOST_AUTH_METHOD/);
    expect(text).not.toContain("\r");
  });

  it("uses a clearly local-only dummy credential", () => {
    expect(db?.environment?.["POSTGRES_PASSWORD"]).toMatch(/local_only/);
  });

  it.skipIf(!dockerAvailable())("is valid according to `docker compose config`", () => {
    const result = spawnSync("docker", ["compose", "config", "-q"], {
      cwd: ROOT,
      encoding: "utf8",
    });
    expect(result.status, result.stderr).toBe(0);
  });
});
