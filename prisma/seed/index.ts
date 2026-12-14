import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client.ts";
import type { EnvSource } from "../../src/server/config/env-schema.ts";
import { resolveDemoPassword } from "./demo-accounts.ts";
import { assertSeedAllowed } from "./guard.ts";
import { seedPreview } from "./preview.ts";

// Entry point of `prisma db seed` (command set in prisma.config.ts). Runs over the direct
// DATABASE_URL_UNPOOLED, like migrations. Reference data (reference.ts, STORY-05.xx) is added
// here when its licence evidence is on record (H4). The environment guard runs first (AC-10), so
// where it refuses, no connection is opened and no demo account can exist.

/** One connection is enough for a serial seed; a second covers Prisma's own bookkeeping query. */
const SEED_POOL_MAX = 2;
/** The seed runs on the build machine against a database that may be waking up (Neon resume). */
const SEED_CONNECT_TIMEOUT_MS = 10_000;

/** Every seed step, in order. Each must be idempotent and synthetic. */
export async function runSeed(
  db: PrismaClient,
  options: { readonly demoPassword?: string | undefined } = {},
): Promise<void> {
  await seedPreview(db, options);
}

/** What the seed needs once every check that needs no connection has passed. */
interface SeedPlan {
  readonly connectionString: string;
  readonly demoPassword: string | undefined;
}

/**
 * Every check that needs no connection, in order: the environment guard first (before the
 * connection string is read, AC-10), then the demo password, then the database URL. Prints why and
 * returns `undefined` when the seed must stop.
 */
function planSeed(env: EnvSource): SeedPlan | undefined {
  const permission = assertSeedAllowed(env);
  if (!permission.allowed) {
    console.error(permission.message);
    return undefined;
  }
  const demo = resolveDemoPassword(env, permission.appEnv);
  if (demo.kind === "fail") {
    console.error(demo.message);
    return undefined;
  }
  if (demo.kind === "skip") console.log(demo.message);

  const connectionString = env["DATABASE_URL_UNPOOLED"];
  if (connectionString === undefined || connectionString === "") {
    console.error("Seed stopped: DATABASE_URL_UNPOOLED is missing. See .env.example.");
    return undefined;
  }
  return { connectionString, demoPassword: demo.kind === "use" ? demo.password : undefined };
}

async function main(): Promise<void> {
  const plan = planSeed(process.env);
  if (plan === undefined) {
    process.exitCode = 1;
    return;
  }
  const db = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: plan.connectionString,
      max: SEED_POOL_MAX,
      connectionTimeoutMillis: SEED_CONNECT_TIMEOUT_MS,
    }),
  });
  try {
    await runSeed(db, { demoPassword: plan.demoPassword });
    console.log("Seed finished.");
  } catch (error) {
    // Name and code only: connection errors can carry host names or credentials.
    const code = error instanceof Error && "code" in error ? String(error.code) : "unknown";
    console.error(`Seed failed (${error instanceof Error ? error.name : "error"}, code ${code}).`);
    process.exitCode = 1;
  } finally {
    await db.$disconnect();
  }
}

if (import.meta.main) await main();
