import { spawn, spawnSync, type SpawnSyncReturns } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { Prisma } from "../../../src/generated/prisma/client";
import { ROOT, adminUrl, connect } from "../../integration/setup";

// Shared helpers for the QA acceptance tests of NUT-12 (STORY-01.02). They reuse the developer's
// harness (tests/integration/setup.ts), which refuses every non-local database, and add what the
// QA cases need: a throwaway copy of the Prisma project for mutation checks, schema fingerprints
// and a repository file listing. Synthetic values only.

export { ROOT, adminUrl, connect };
export {
  createDatabase,
  createMigratedDatabase,
  migrateDeploy,
  runPrisma,
  runSeed,
  snapshotDatabase,
  type TestDatabase,
} from "../../integration/setup";

/** Obviously fake secret, assembled at runtime so no committed text looks like a credential. */
export const SENTINEL = ["SENTINEL", "SECRET", "7f3a9c"].join("_");

const PRISMA_CLI = resolve(ROOT, "node_modules", "prisma", "build", "index.js");

/** The same server and credentials as `base`, another database name. */
export function urlForDatabase(base: string, name: string): string {
  const url = new URL(base);
  url.pathname = `/${name}`;
  return url.toString();
}

/** Migration folder names, oldest first (Prisma applies them in this order). */
export function migrationFolders(root: string = ROOT): string[] {
  return readdirSync(resolve(root, "prisma", "migrations"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

/**
 * A disposable copy of the Prisma project (schema, config, migrations) inside `.claude/tmp`, so a
 * check can add a migration, change the schema or swap the seed without touching the real files.
 * It sits under the repository so `prisma/config` and `@prisma/adapter-pg` resolve from the
 * repository's `node_modules`.
 */
export interface ScratchProject {
  readonly dir: string;
  /** Adds a migration folder with the given SQL. */
  addMigration(folder: string, sql: string): void;
  /** Replaces the Prisma schema. */
  setSchema(text: string): void;
  /** Replaces the seed folder with the real one plus a generated client, ready to run. */
  prepareSeed(previewSource: string): void;
  /** Runs the Prisma CLI with this project as the working directory. */
  prisma(args: readonly string[], env: Readonly<Record<string, string>>): SpawnSyncReturns<string>;
  /** Runs the scratch seed entry point. */
  seed(env: Readonly<Record<string, string>>): SpawnSyncReturns<string>;
  dispose(): void;
}

/** Files outside `prisma/seed` that the seed imports, so a scratch copy can run it. */
const SEED_DEPENDENCIES = [
  "scripts/vercel-build.ts",
  "src/server/config/env-schema.ts",
  "src/server/config/dev-pages-config.ts",
  "src/server/config/sentry-env.ts",
  "src/server/auth/argon2-core.ts",
  "src/lib/contracts/auth-fields.ts",
  "src/lib/zod-config.ts",
  "src/lib/zod-surface.ts",
];

export function createScratchProject(): ScratchProject {
  const base = resolve(ROOT, ".claude", "tmp");
  mkdirSync(base, { recursive: true });
  const dir = mkdtempSync(join(base, "qa-nut12-"));
  cpSync(resolve(ROOT, "prisma", "migrations"), join(dir, "prisma", "migrations"), {
    recursive: true,
  });
  cpSync(resolve(ROOT, "prisma", "schema.prisma"), join(dir, "prisma", "schema.prisma"));
  cpSync(resolve(ROOT, "prisma.config.ts"), join(dir, "prisma.config.ts"));

  return {
    dir,
    addMigration(folder, sql) {
      const target = join(dir, "prisma", "migrations", folder);
      mkdirSync(target, { recursive: true });
      writeFileSync(join(target, "migration.sql"), sql);
    },
    setSchema(text) {
      writeFileSync(join(dir, "prisma", "schema.prisma"), text);
    },
    prepareSeed(previewSource) {
      cpSync(resolve(ROOT, "prisma", "seed"), join(dir, "prisma", "seed"), { recursive: true });
      cpSync(resolve(ROOT, "src", "generated"), join(dir, "src", "generated"), { recursive: true });
      // What the seed's guard and hasher import (NUT-18): the same files, at the same relative paths.
      for (const file of SEED_DEPENDENCIES) {
        mkdirSync(dirname(join(dir, file)), { recursive: true });
        cpSync(resolve(ROOT, file), join(dir, file));
      }
      writeFileSync(join(dir, "prisma", "seed", "preview.ts"), previewSource);
    },
    prisma(args, env) {
      return spawnSync(process.execPath, [PRISMA_CLI, ...args], {
        cwd: dir,
        encoding: "utf8",
        env: { ...process.env, ...env },
      });
    },
    seed(env) {
      return spawnSync(process.execPath, ["prisma/seed/index.ts"], {
        cwd: dir,
        encoding: "utf8",
        env: { APP_ENV: "ci", ...process.env, ...env },
      });
    },
    dispose() {
      // Windows can hold a scratch file for a moment (virus scanner, indexer): retry, and never
      // fail a test on cleanup of a throwaway folder under the git-ignored .claude/tmp.
      try {
        rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
      } catch {
        // left for the housekeeper
      }
    },
  };
}

/** Result of an asynchronous child process. */
export interface ChildResult {
  readonly status: number | null;
  readonly output: string;
}

/** Runs a child process without blocking, so two of them can overlap (concurrency checks). */
export function runAsync(
  command: string,
  args: readonly string[],
  options: { cwd: string; env: Readonly<Record<string, string | undefined>> },
): Promise<ChildResult> {
  return new Promise((resolvePromise) => {
    const child = spawn(command, [...args], {
      cwd: options.cwd,
      env: { ...process.env, ...options.env },
    });
    let output = "";
    child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
    child.on("close", (status) => {
      resolvePromise({ status, output });
    });
  });
}

/** Prisma CLI entry, for callers that need to run it asynchronously. */
export const prismaCli = PRISMA_CLI;

/**
 * Everything a "this run changed nothing" assertion needs beyond rows: columns, indexes, triggers,
 * extensions with their versions, and the bookkeeping rows. Enumerated from the catalogue, so later
 * migrations are covered without editing the test.
 */
export async function schemaFingerprint(db: ReturnType<typeof connect>): Promise<string> {
  const [row] = await db.$queryRaw<{ fingerprint: string }[]>(Prisma.sql`
    SELECT md5(concat_ws('#',
      (SELECT coalesce(string_agg(extname || ':' || extversion || ':' || extnamespace::regnamespace::text, ',' ORDER BY extname), '') FROM pg_extension),
      (SELECT coalesce(string_agg(table_name || '.' || column_name || ':' || data_type || ':' || is_nullable, ',' ORDER BY table_name, ordinal_position), '')
         FROM information_schema.columns WHERE table_schema = 'public'),
      (SELECT coalesce(string_agg(indexdef, ',' ORDER BY indexname), '') FROM pg_indexes WHERE schemaname = 'public'),
      (SELECT coalesce(string_agg(tgname, ',' ORDER BY tgname), '') FROM pg_trigger WHERE NOT tgisinternal),
      (SELECT coalesce(string_agg(migration_name || ':' || checksum || ':' || started_at::text || ':' || coalesce(finished_at::text, ''), ',' ORDER BY migration_name), '')
         FROM _prisma_migrations)
    )) AS fingerprint`);
  return row?.fingerprint ?? "";
}

/** True when the Docker CLI answers (used to skip, loudly named, the one check that needs it). */
export function dockerAvailable(): boolean {
  return (
    spawnSync("docker", ["version", "--format", "{{.Client.Version}}"], { encoding: "utf8" })
      .status === 0
  );
}

/** Tracked text files of the repository (`git ls-files`), as forward-slash paths. */
export function trackedFiles(): string[] {
  const result = spawnSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" });
  if (result.status !== 0) throw new Error("git ls-files failed");
  return result.stdout.split("\0").filter((path) => path !== "" && existsSync(resolve(ROOT, path)));
}

export { readText as readRepoFile } from "../../support/files";

/** Counts the sessions of one database from the admin connection. */
export async function sessionCount(databaseName: string): Promise<number> {
  const admin = connect(adminUrl());
  try {
    const [row] = await admin.$queryRaw<{ sessions: number }[]>(
      Prisma.sql`SELECT count(*)::int AS sessions FROM pg_stat_activity WHERE datname = ${databaseName}`,
    );
    return row?.sessions ?? 0;
  } finally {
    await admin.$disconnect();
  }
}
