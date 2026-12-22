import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parse } from "yaml";
import { Prisma } from "../../../src/generated/prisma/client";
import {
  TEST_AUTH_SECRET,
  TEST_DEV_PAGES_KEY,
  TEST_RATE_LIMIT_SECRET,
} from "../../support/auth-secret";
import { ROOT, SENTINEL, createDatabase, readRepoFile, type TestDatabase } from "./helpers";

// Test conditions for the rulings of architecture v1.0.4 on the NUT-12 reviews (PRF-01, PRF-02,
// SEC-01). Each group is dormant until the developer's fix pass lands: it is a pending `it.todo`
// while the feature is absent, and runs for real the moment it is present, so the re-verification
// needs no further edit. The report lists them as "pending re-verification".

const hasLiveRoute = existsSync(resolve(ROOT, "src", "app", "api", "live", "route.ts"));
const buildScript = readFileSync(resolve(ROOT, "scripts", "vercel-build.ts"), "utf8");
const hasGuardRows = buildScript.includes("VERCEL_TARGET_ENV");
const manifest = JSON.parse(readRepoFile("package.json")) as { scripts: Record<string, string> };
const hasPostinstall = manifest.scripts["postinstall"] !== undefined;

if (hasLiveRoute)
  describe("PRF-01: GET /api/live is DB-free", () => {
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it("answers 200 with exactly { status: ok }, no-store, and no database variable is needed", async () => {
      vi.resetModules();
      vi.stubEnv("APP_ENV", "ci");
      vi.stubEnv("EMAIL_TRANSPORT", "outbox");
      vi.stubEnv("DATABASE_URL", `postgresql://u:${SENTINEL}@127.0.0.1:1/never`);
      vi.stubEnv("DATABASE_URL_UNPOOLED", `postgresql://u:${SENTINEL}@127.0.0.1:1/never`);
      // The module does not exist until the developer pass lands, so its path is computed, not imported statically.
      const routePath = ["..", "..", "..", "src", "app", "api", "live", "route"].join("/");
      const route = (await import(/* @vite-ignore */ routePath)) as {
        GET: () => Promise<Response> | Response;
      };
      const response = await route.GET();
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ status: "ok" });
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("set-cookie")).toBeNull();
    });

    it("never imports the database module (so it cannot wake Neon)", () => {
      const source = readRepoFile("src/app/api/live/route.ts");
      expect(source).not.toMatch(/@\/server\/(db|health)|generated\/prisma|\$queryRaw/);
    });
  });
if (!hasLiveRoute)
  describe("PRF-01 (pending re-verification)", () => {
    it.todo(
      "GET /api/live answers 200 { status: ok }, no-store, with the database down, and never imports the db module",
    );
    it.todo(
      "e2e: /api/live stays 200 while the QA-owned database is dropped, and /api/health answers 503 at the same moment",
    );
  });

if (hasGuardRows)
  describe("SEC-01: vercel-build guard rows (architecture 9.2 rule 1, v1.0.4)", () => {
    let database: TestDatabase | undefined;
    afterEach(async () => {
      await database?.drop();
      database = undefined;
    });

    async function run(extra: Record<string, string | undefined>) {
      database = await createDatabase();
      const env: NodeJS.ProcessEnv = {
        NODE_ENV: "test",
        PATH: process.env["PATH"] ?? "",
        APP_ENV: "preview",
        EMAIL_TRANSPORT: "outbox",
        DATABASE_URL: database.url,
        DATABASE_URL_UNPOOLED: database.url,
        BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
        RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
        DEV_PAGES_KEY: TEST_DEV_PAGES_KEY,
      };
      for (const [key, value] of Object.entries(extra)) if (value !== undefined) env[key] = value;
      const result = spawnSync(process.execPath, ["scripts/vercel-build.ts"], {
        cwd: ROOT,
        encoding: "utf8",
        env,
      });
      const [state] = await database.db.$queryRaw<{ touched: boolean }[]>(
        Prisma.sql`SELECT to_regclass('public._prisma_migrations') IS NOT NULL AS touched`,
      );
      return { result, touched: state?.touched ?? true };
    }

    it.each([
      ["VERCEL=1 with VERCEL_ENV unset", { VERCEL: "1" }],
      ["VERCEL=1 with VERCEL_ENV empty", { VERCEL: "1", VERCEL_ENV: "" }],
      ["VERCEL=1 with VERCEL_ENV whitespace", { VERCEL: "1", VERCEL_ENV: "  " }],
      ["VERCEL_TARGET_ENV=production", { VERCEL_ENV: "preview", VERCEL_TARGET_ENV: "production" }],
      [
        "VERCEL_TARGET_ENV=Production (case)",
        { VERCEL_ENV: "preview", VERCEL_TARGET_ENV: "Production" },
      ],
      [
        "VERCEL_TARGET_ENV=staging (custom environment)",
        { VERCEL_ENV: "preview", VERCEL_TARGET_ENV: "staging" },
      ],
    ])("%s is refused before any step", async (_name, extra) => {
      const { result, touched } = await run(extra);
      expect(result.status).toBe(1);
      expect(result.stdout).not.toContain("prisma migrate deploy");
      expect(touched).toBe(false);
    });

    it.each([
      ["VERCEL_TARGET_ENV unset", {}],
      ["VERCEL_TARGET_ENV empty", { VERCEL_TARGET_ENV: "" }],
      ["VERCEL_TARGET_ENV=preview", { VERCEL_TARGET_ENV: "preview" }],
      ["VERCEL_TARGET_ENV=development", { VERCEL_TARGET_ENV: "development" }],
    ])(
      "%s has no effect (the chain starts; the guard is the only thing under test)",
      async (_name, extra) => {
        // Pooled URL unreachable so the chain stops at the migrate step on a bad URL, never at next build.
        const { result } = await run({
          VERCEL_ENV: "preview",
          DATABASE_URL_UNPOOLED: `postgresql://u:p@127.0.0.1:1/x`,
          ...extra,
        });
        expect(result.stdout).toContain("prisma migrate deploy");
      },
    );
  });
if (!hasGuardRows)
  describe("SEC-01 (pending re-verification)", () => {
    it.todo("VERCEL=1 with VERCEL_ENV unset or empty is refused, exit 1, before any step");
    it.todo(
      "VERCEL_TARGET_ENV=production (any case) or any value other than preview/development is refused, exit 1",
    );
    it.todo(
      "VERCEL_TARGET_ENV unset, empty, preview, development have no effect; local and CI runs (VERCEL unset) still run",
    );
  });

if (hasPostinstall)
  describe("PRF-02: a clean checkout generates the Prisma client at install", () => {
    it("postinstall is `prisma generate` and does not touch a database", () => {
      expect(manifest.scripts["postinstall"]).toBe("prisma generate");
    });

    it("the CI quality job has no separate generate step, so every run proves a clean checkout builds", () => {
      const workflow = parse(readRepoFile(".github/workflows/ci.yml")) as {
        jobs: Record<string, { steps: { run?: string }[] }>;
      };
      const quality = (workflow.jobs["quality"]?.steps ?? []).map((step) => step.run ?? "");
      expect(quality).not.toContain("npx prisma generate");
    });

    it("no CI job or script installs with --ignore-scripts", () => {
      expect(readRepoFile(".github/workflows/ci.yml")).not.toContain("--ignore-scripts");
    });
  });
if (!hasPostinstall)
  describe("PRF-02 (pending re-verification)", () => {
    it.todo(
      "package.json postinstall is `prisma generate`; the CI quality job drops its explicit `npx prisma generate` step",
    );
    it.todo(
      "clean-clone proof: `npm ci` then `VERCEL_ENV=preview npm run vercel-build` on a fresh database reaches next build (was ERR_MODULE_NOT_FOUND at the seed step on 06ae229)",
    );
  });
