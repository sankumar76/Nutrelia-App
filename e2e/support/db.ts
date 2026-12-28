import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { E2E_RATE_LIMIT_SECRET } from "../../playwright.config";
import { accountKey, hashKey } from "../../src/server/rate-limit/keys";
import { LOCAL_DATABASE_URL } from "./local-database";

// A direct connection to the database the e2e server uses (the same DATABASE_URL), for the few
// specs that must change state no page can: here, revoking a session behind the browser's back.

/** Runs `work` with a client on the database the e2e server uses, and always disconnects it. */
async function withDb<T>(work: (db: PrismaClient) => Promise<T>): Promise<T> {
  const adapter = new PrismaPg({
    connectionString: process.env["DATABASE_URL"] ?? LOCAL_DATABASE_URL,
  });
  const db = new PrismaClient({ adapter });
  try {
    return await work(db);
  } finally {
    await db.$disconnect();
  }
}

/** Confirms an address, for specs that need a verified person and not the mail flow. */
export async function markEmailVerified(email: string): Promise<void> {
  await withDb((db) =>
    db.appUser.update({ where: { email: email.toLowerCase() }, data: { emailVerified: true } }),
  );
}

/** Whether the address has been confirmed. */
export function isVerified(email: string): Promise<boolean> {
  return withDb(async (db) => {
    const user = await db.appUser.findUniqueOrThrow({ where: { email: email.toLowerCase() } });
    return user.emailVerified;
  });
}

/** How many accounts have this User ID (as typed or lower-cased). */
export function countAccountsNamed(username: string): Promise<number> {
  return withDb((db) => db.appUser.count({ where: { username: username.toLowerCase() } }));
}

/**
 * Deletes every session of the account with this User ID (as typed or lower-cased) and returns how
 * many rows went. The cookie in the browser stays validly signed but no longer has a session.
 */
export function deleteSessionsOf(username: string): Promise<number> {
  return withDb(async (db) => {
    const { count } = await db.authSession.deleteMany({
      where: { user: { username: username.toLowerCase() } },
    });
    return count;
  });
}

/** One row of `auth_attempt` as the throttle specs read it (NUT-97): never the raw key. */
export interface AttemptRow {
  readonly action: string;
  readonly keyType: string;
  readonly keyHash: string;
  readonly success: boolean;
}

/** Every `auth_attempt` row, read straight from the database the server uses. */
export function readAuthAttempts(): Promise<AttemptRow[]> {
  return withDb((db) =>
    db.authAttempt.findMany({
      select: { action: true, keyType: true, keyHash: true, success: true },
    }),
  );
}

/**
 * Removes the log-in throttle rows of one account (NUT-97): the `ACCOUNT` key is an HMAC of the
 * account id, so the row is found the way the server finds it. For specs that fail many log-ins on
 * one shared account and must not trip the limit of five in 15 minutes; they call it before each
 * test. Returns how many rows went (0 when the account does not exist).
 */
export function clearLoginAttemptsOf(username: string): Promise<number> {
  return withDb(async (db) => {
    const account = await db.appUser.findUnique({
      where: { username: username.toLowerCase() },
      select: { id: true },
    });
    if (account === null) return 0;
    const secret = process.env["RATE_LIMIT_HMAC_SECRET"] ?? E2E_RATE_LIMIT_SECRET;
    const { count } = await db.authAttempt.deleteMany({
      where: {
        action: "LOGIN",
        keyType: "ACCOUNT",
        keyHash: hashKey(secret, accountKey(account.id)),
      },
    });
    return count;
  });
}
