import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { LOCAL_DATABASE_URL } from "./local-database";

// QA helpers for the NUT-18 specs: read-only counts of what a login or a logout did to the database
// the e2e server uses. Not a test file.

async function withDb<T>(run: (db: PrismaClient) => Promise<T>): Promise<T> {
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env["DATABASE_URL"] ?? LOCAL_DATABASE_URL }),
  });
  try {
    return await run(db);
  } finally {
    await db.$disconnect();
  }
}

/** How many session rows the account with this User ID (any case) has right now. */
export function sessionCountOf(username: string): Promise<number> {
  return withDb((db) =>
    db.authSession.count({ where: { user: { username: username.toLowerCase() } } }),
  );
}

/** Total session rows of every account (a failed log-in must not change it). */
export function sessionTotal(): Promise<number> {
  return withDb((db) => db.authSession.count());
}

/** Removes the account with this User ID (cascades to its sessions): a "deleted user" cookie case. */
export function deleteUser(username: string): Promise<number> {
  return withDb(
    async (db) =>
      (await db.appUser.deleteMany({ where: { username: username.toLowerCase() } })).count,
  );
}
