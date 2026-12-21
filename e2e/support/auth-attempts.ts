import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { E2E_RATE_LIMIT_SECRET } from "../../playwright.config";
import { accountKey, emailKey, hashKey } from "../../src/server/rate-limit/keys";
import { LOCAL_DATABASE_URL } from "./local-database";

// QA helpers for the NUT-97 specs: read and age the throttle rows of ONE account or ONE e-mail, so
// two parallel specs never touch each other's rows. They use the database the e2e server uses.

const SECONDS = 1_000;

export interface AccountAttempt {
  readonly action: string;
  readonly keyType: string;
  readonly success: boolean;
  readonly ageSeconds: number;
}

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

const secret = (): string => process.env["RATE_LIMIT_HMAC_SECRET"] ?? E2E_RATE_LIMIT_SECRET;

async function accountHash(db: PrismaClient, username: string): Promise<string | null> {
  const account = await db.appUser.findUnique({
    where: { username: username.toLowerCase() },
    select: { id: true },
  });
  return account === null ? null : hashKey(secret(), accountKey(account.id));
}

/** The LOGIN rows under the ACCOUNT key of this User ID, newest first. */
export async function readAccountAttempts(username: string): Promise<AccountAttempt[]> {
  return withDb(async (db) => {
    const keyHash = await accountHash(db, username);
    if (keyHash === null) return [];
    const rows = await db.authAttempt.findMany({
      where: { action: "LOGIN", keyType: "ACCOUNT", keyHash },
      orderBy: { attemptedAt: "desc" },
    });
    return rows.map((row) => ({
      action: row.action,
      keyType: row.keyType,
      success: row.success,
      ageSeconds: Math.round((Date.now() - row.attemptedAt.getTime()) / SECONDS),
    }));
  });
}

/** Moves every LOGIN/ACCOUNT row of this User ID back in time by `seconds`; returns how many. */
export async function ageAccountAttempts(username: string, seconds: number): Promise<number> {
  return withDb(async (db) => {
    const keyHash = await accountHash(db, username);
    if (keyHash === null) return 0;
    const rows = await db.authAttempt.findMany({
      where: { action: "LOGIN", keyType: "ACCOUNT", keyHash },
    });
    for (const row of rows) {
      await db.authAttempt.update({
        where: { id: row.id },
        data: { attemptedAt: new Date(row.attemptedAt.getTime() - seconds * SECONDS) },
      });
    }
    return rows.length;
  });
}

/** Moves every SIGNUP/EMAIL row of this address back in time by `seconds`; returns how many. */
export async function ageEmailAttempts(email: string, seconds: number): Promise<number> {
  return withDb(async (db) => {
    const keyHash = hashKey(secret(), emailKey(email));
    const rows = await db.authAttempt.findMany({
      where: { action: "SIGNUP", keyType: "EMAIL", keyHash },
    });
    for (const row of rows) {
      await db.authAttempt.update({
        where: { id: row.id },
        data: { attemptedAt: new Date(row.attemptedAt.getTime() - seconds * SECONDS) },
      });
    }
    return rows.length;
  });
}
