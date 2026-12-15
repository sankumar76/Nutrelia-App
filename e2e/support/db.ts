import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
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
