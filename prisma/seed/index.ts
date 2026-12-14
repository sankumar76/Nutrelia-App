import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client.ts";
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

/**
 * A little over the 40-line guideline (coding standards section 1) by design: `main` is one straight
 * sequence of stop conditions whose ORDER is the AC-10 contract (guard, demo password, database URL,
 * then a client), and two source scans pin that order in this function's own text. Splitting it
 * would hide the order.
 */
async function main(): Promise<void> {
  // First: before the connection string is read and before any client is built (AC-10).
  const permission = assertSeedAllowed(process.env);
  if (!permission.allowed) {
    console.error(permission.message);
    process.exitCode = 1;
    return;
  }
  const demo = resolveDemoPassword(process.env, permission.appEnv);
  if (demo.kind === "fail") {
    console.error(demo.message);
    process.exitCode = 1;
    return;
  }
  if (demo.kind === "skip") console.log(demo.message);

  const connectionString = process.env["DATABASE_URL_UNPOOLED"];
  if (connectionString === undefined || connectionString === "") {
    console.error("Seed stopped: DATABASE_URL_UNPOOLED is missing. See .env.example.");
    process.exitCode = 1;
    return;
  }

  const db = new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      max: SEED_POOL_MAX,
      connectionTimeoutMillis: SEED_CONNECT_TIMEOUT_MS,
    }),
  });
  try {
    await runSeed(db, demo.kind === "use" ? { demoPassword: demo.password } : {});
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
