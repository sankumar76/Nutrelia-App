import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { LOCAL_DATABASE_URL } from "./local-database";

// Test helper for the `email_outbox` table: specs put rows in directly (no app code sends mail in
// Sprint 1) and clear them again. Synthetic data only: addresses on `example.test`.

export interface OutboxSeedRow {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly createdAt?: Date;
}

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

export async function clearOutbox(): Promise<void> {
  await withOutboxDb((db) => db.emailOutbox.deleteMany());
}

export async function seedOutbox(rows: readonly OutboxSeedRow[]): Promise<void> {
  await withOutboxDb((db) =>
    db.emailOutbox.createMany({
      data: rows.map((row) => ({
        toAddress: row.to,
        subject: row.subject,
        bodyText: row.text,
        ...(row.createdAt === undefined ? {} : { createdAt: row.createdAt }),
      })),
    }),
  );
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
