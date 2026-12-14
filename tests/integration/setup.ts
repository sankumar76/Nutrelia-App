import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { parse } from "pg-connection-string";
import { Prisma, PrismaClient } from "../../src/generated/prisma/client";
import { ROOT } from "../support/files";

// Harness for tests that need a real PostgreSQL 17 (architecture section 13: no database mocks).
// Every test file creates its own throwaway database on the server named by DATABASE_URL_UNPOOLED
// (the local docker-compose service, or the CI service container), migrates it, and drops it.

export { ROOT };

/** The docker-compose.yml service. Used when no URL is configured, so `npm test` works after `npm run db:up`. */
const LOCAL_COMPOSE_URL = "postgresql://nutrelia:nutrelia_local_only@localhost:55432/nutrelia";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

/** Pool size for the per-test connections: one test file at a time, a handful of statements. */
const TEST_POOL_MAX = 2;

/**
 * Every host a client could end up connecting to for this URL: the one in the URL itself, and the
 * one the driver actually resolves (node-postgres lets a `host` or `hostaddr` query parameter
 * override the URL host, DEF-003). Parsed with the driver's own parser, so the two cannot differ.
 */
function targetHosts(url: string): string[] {
  const authority = new URL(url).hostname.replace(/^\[(.+)\]$/, "$1");
  // Only the host is read; libpq semantics for sslmode avoid the driver's "treated as verify-full" warning.
  const config = parse(url, { useLibpqCompat: true });
  return [authority, config.host, config["hostaddr"]].filter(
    (host): host is string => typeof host === "string" && host !== "",
  );
}

/**
 * Refuses any database that is not on this machine (or the CI service container, which is
 * reached through localhost). Tests create and drop databases, so a hosted URL copied into a
 * shell by mistake must never get that far. The message gives the reason, never the URL.
 */
export function assertLocalDatabase(url: string): void {
  let hosts: string[];
  try {
    hosts = targetHosts(url);
  } catch {
    throw new Error("Refusing to run: the database URL is not a valid URL.");
  }
  if (hosts.length === 0 || !hosts.every((host) => LOCAL_HOSTS.has(host))) {
    throw new Error(
      "Refusing to run integration tests: the database host is not local. " +
        "Tests only run against the docker-compose database or the CI service container.",
    );
  }
}

/** Admin connection used to create and drop the per-test databases. */
export function adminUrl(): string {
  if (
    process.env["DATABASE_URL_UNPOOLED"] === undefined &&
    existsSync(resolve(ROOT, ".env.local"))
  ) {
    process.loadEnvFile(resolve(ROOT, ".env.local"));
  }
  const url = process.env["DATABASE_URL_UNPOOLED"] ?? LOCAL_COMPOSE_URL;
  assertLocalDatabase(url);
  return url;
}

function urlForDatabase(base: string, name: string): string {
  const url = new URL(base);
  url.pathname = `/${name}`;
  return url.toString();
}

/** Prisma client over the pg adapter, as the app and the seed use it. */
export function connect(url: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: TEST_POOL_MAX }) });
}

/** Quotes a SQL identifier that came from the catalogue or from `randomDatabaseName`. */
function quoteIdentifier(name: string): Prisma.Sql {
  return Prisma.raw(`"${name.replaceAll('"', '""')}"`);
}

export interface TestDatabase {
  readonly name: string;
  readonly url: string;
  /** Connection to this database. Closed by `drop`. */
  readonly db: PrismaClient;
  drop(): Promise<void>;
}

/** An empty database, owned by this test only. Call `drop` in `afterAll`. */
export async function createDatabase(): Promise<TestDatabase> {
  const base = adminUrl();
  const name = `nutrelia_test_${randomBytes(6).toString("hex")}`;
  const admin = connect(base);
  try {
    await admin.$executeRaw(Prisma.sql`CREATE DATABASE ${quoteIdentifier(name)}`);
  } catch {
    // The cause can carry the connection string; say what to do instead.
    throw new Error(
      "Cannot create a test database. Start the local database with `npm run db:up` " +
        "(README, Database), or set DATABASE_URL_UNPOOLED to a local PostgreSQL 17.",
    );
  } finally {
    await admin.$disconnect();
  }

  const url = urlForDatabase(base, name);
  const db = connect(url);
  return {
    name,
    url,
    db,
    async drop() {
      await db.$disconnect();
      const cleanup = connect(base);
      try {
        await cleanup.$executeRaw(
          Prisma.sql`DROP DATABASE IF EXISTS ${quoteIdentifier(name)} WITH (FORCE)`,
        );
      } finally {
        await cleanup.$disconnect();
      }
    },
  };
}

/**
 * The environment of a child that runs the seed: `APP_ENV` defaults to `ci`, because the seed
 * refuses to start without an allowed one (architecture section 9.2 rule 4, NUT-18 AC-10). The shell's
 * own value, then the caller's, win over the default.
 */
export function seedEnvironment(
  env: Readonly<Record<string, string | undefined>>,
): NodeJS.ProcessEnv {
  return { ...process.env, APP_ENV: process.env["APP_ENV"] ?? "ci", ...env };
}

/** Runs the Prisma CLI in the repository with the given environment overrides. */
export function runPrisma(
  args: readonly string[],
  env: Readonly<Record<string, string>>,
): SpawnSyncReturns<string> {
  return spawnSync(
    process.execPath,
    [resolve(ROOT, "node_modules", "prisma", "build", "index.js"), ...args],
    { cwd: ROOT, encoding: "utf8", env: seedEnvironment(env) },
  );
}

/** `prisma migrate deploy` against one database, as `vercel-build` does. */
export function migrateDeploy(url: string): SpawnSyncReturns<string> {
  return runPrisma(["migrate", "deploy"], { DATABASE_URL_UNPOOLED: url });
}

/** A database with every committed migration applied. */
export async function createMigratedDatabase(): Promise<TestDatabase> {
  const database = await createDatabase();
  const result = migrateDeploy(database.url);
  if (result.status !== 0) {
    await database.drop();
    throw new Error("prisma migrate deploy failed while preparing the test database.");
  }
  return database;
}

/** Runs the seed entry point (the command `prisma db seed` runs) against one database. */
export function runSeed(env: Readonly<Record<string, string>>): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, ["prisma/seed/index.ts"], {
    cwd: ROOT,
    encoding: "utf8",
    env: seedEnvironment(env),
  });
}

export interface DatabaseSnapshot {
  readonly extensions: readonly string[];
  /** Per table in `public`: row count and a content hash. `_prisma_migrations` is listed apart. */
  readonly tables: Readonly<Record<string, { readonly rows: number; readonly hash: string }>>;
  readonly migrations: readonly { readonly name: string; readonly checksum: string }[];
}

/**
 * Everything a "second run changes nothing" assertion needs. Tables are enumerated from the
 * catalogue, so tables added by later stories are covered without editing the tests.
 */
export async function snapshotDatabase(db: PrismaClient): Promise<DatabaseSnapshot> {
  const extensions = await db.$queryRaw<{ extname: string }[]>(
    Prisma.sql`SELECT extname FROM pg_extension ORDER BY extname`,
  );
  const names = await db.$queryRaw<{ tablename: string }[]>(
    Prisma.sql`SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`,
  );
  const tables: Record<string, { rows: number; hash: string }> = {};
  for (const { tablename } of names) {
    if (tablename === "_prisma_migrations") continue;
    const [summary] = await db.$queryRaw<{ rows: number; hash: string }[]>(
      Prisma.sql`SELECT count(*)::int AS rows,
                        md5(coalesce(string_agg(t::text, '|' ORDER BY t::text), '')) AS hash
                 FROM ${quoteIdentifier(tablename)} t`,
    );
    if (summary !== undefined) tables[tablename] = summary;
  }
  const migrations = await db.$queryRaw<{ name: string; checksum: string }[]>(
    Prisma.sql`SELECT migration_name AS name, checksum FROM _prisma_migrations ORDER BY migration_name`,
  );
  return { extensions: extensions.map((row) => row.extname), tables, migrations };
}
