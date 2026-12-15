import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { E2E_RATE_LIMIT_SECRET } from "../../playwright.config";
import { accountKey, hashKey } from "../../src/server/rate-limit/keys";
import { LOCAL_DATABASE_URL } from "./local-database";

// A direct connection to the database the e2e server uses (the same DATABASE_URL), for the few
// specs that must change state no page can: here, revoking a session behind the browser's back.

/**
 * Deletes every session of the account with this User ID (as typed or lower-cased) and returns how
 * many rows went. The cookie in the browser stays validly signed but no longer has a session.
 */
export async function deleteSessionsOf(username: string): Promise<number> {
  const adapter = new PrismaPg({
    connectionString: process.env["DATABASE_URL"] ?? LOCAL_DATABASE_URL,
  });
  const db = new PrismaClient({ adapter });
  try {
    const { count } = await db.authSession.deleteMany({
      where: { user: { username: username.toLowerCase() } },
    });
    return count;
  } finally {
    await db.$disconnect();
  }
}

/** One row of `auth_attempt` as the throttle specs read it (NUT-97): never the raw key. */
export interface AttemptRow {
  readonly action: string;
  readonly keyType: string;
  readonly keyHash: string;
  readonly success: boolean;
}

/** Every `auth_attempt` row, read straight from the database the server uses. */
export async function readAuthAttempts(): Promise<AttemptRow[]> {
  const adapter = new PrismaPg({
    connectionString: process.env["DATABASE_URL"] ?? LOCAL_DATABASE_URL,
  });
  const db = new PrismaClient({ adapter });
  try {
    return await db.authAttempt.findMany({
      select: { action: true, keyType: true, keyHash: true, success: true },
    });
  } finally {
    await db.$disconnect();
  }
}

/**
 * Removes the log-in throttle rows of one account (NUT-97): the `ACCOUNT` key is an HMAC of the
 * account id, so the row is found the way the server finds it. For specs that fail many log-ins on
 * one shared account and must not trip the limit of five in 15 minutes; they call it before each
 * test. Returns how many rows went (0 when the account does not exist).
 */
export async function clearLoginAttemptsOf(username: string): Promise<number> {
  const adapter = new PrismaPg({
    connectionString: process.env["DATABASE_URL"] ?? LOCAL_DATABASE_URL,
  });
  const db = new PrismaClient({ adapter });
  try {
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
  } finally {
    await db.$disconnect();
  }
}
