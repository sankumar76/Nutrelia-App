import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { LOCAL_DATABASE_URL } from "./local-database";

// Test helper for the `email_outbox` table of the shared server. Specs never clear it: sign-up mails
// its link there (NUT-117). A spec that needs a known table owns a scratch database (qa-nut13.ts).

/** Runs `work` with a short-lived client on the database the app under test uses. */
export async function withOutboxDb<T>(work: (db: PrismaClient) => Promise<T>): Promise<T> {
  const url = process.env["DATABASE_URL"] ?? LOCAL_DATABASE_URL;
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 1 }) });
  try {
    return await work(db);
  } finally {
    await db.$disconnect();
  }
}

// NUT-98 AC-3 (C42): the mailbox lists only rows from the last 7 days, on every environment. A fixture
// therefore dates its rows relative to now, never at a fixed calendar date that will age out.

/** A UTC instant `daysAgo` days before today at `hour:minute`, always inside the 7-day window for 0 to 6. */
export function recentUtc(daysAgo: number, hour: number, minute = 0): Date {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysAgo, hour, minute),
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The time as the mailbox page shows it: `3 Dec 2026, 08:00 UTC`. */
export function shownUtc(date: Date): string {
  const two = (n: number): string => String(n).padStart(2, "0");
  return `${String(date.getUTCDate())} ${MONTHS[date.getUTCMonth()] ?? "?"} ${String(date.getUTCFullYear())}, ${two(date.getUTCHours())}:${two(date.getUTCMinutes())} UTC`;
}
