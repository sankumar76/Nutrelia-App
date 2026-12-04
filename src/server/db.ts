import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { getEnv } from "@/server/config/env";

// ADR-001: the runtime always uses the pooled DATABASE_URL through the pg adapter. Migrations and
// the seed use DATABASE_URL_UNPOOLED and never reach this module.

/** Pool size per function instance (architecture section 7, NFR-12); replaces `connection_limit`. */
const POOL_MAX = 5;
/** Neon scale-to-zero wakes in about 0.5 to 1 s; anything slower is an outage, not a cold start. */
const CONNECT_TIMEOUT_MS = 5_000;
/** Release idle connections before the provider closes them from its side. */
const IDLE_TIMEOUT_MS = 30_000;
/**
 * Client-side limit per query, so a query that hangs after connecting frees its pool slot
 * instead of starving every route (NFR-12). Deliberately not `statement_timeout`: node-postgres
 * sends it as a startup parameter, and Neon's PgBouncer pooler rejects every startup parameter
 * it cannot track ("unsupported startup parameter"), which would fail every pooled connection.
 */
const QUERY_TIMEOUT_MS = 10_000;

// cast: globalThis has no typed slot for the hot-reload singleton.
const globalForDb = globalThis as typeof globalThis & { nutreliaDb?: PrismaClient };

function createClient(): PrismaClient {
  const adapter = new PrismaPg({
    connectionString: getEnv().DATABASE_URL,
    max: POOL_MAX,
    connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
    idleTimeoutMillis: IDLE_TIMEOUT_MS,
    query_timeout: QUERY_TIMEOUT_MS,
  });
  return new PrismaClient({ adapter });
}

/**
 * One client per process. It is created on first use, never at import, so a missing or
 * unreachable database cannot fail `next build`; the pool connects on the first query. The
 * instance is kept on `globalThis` so hot reload in development does not open a new pool per edit.
 */
export function getDb(): PrismaClient {
  globalForDb.nutreliaDb ??= createClient();
  return globalForDb.nutreliaDb;
}
