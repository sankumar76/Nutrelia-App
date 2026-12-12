import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";

// Test helper for the `email_outbox` table: specs put rows in directly (no app code sends mail in
// Sprint 1) and clear them again. Synthetic data only: addresses on `example.test`.

const LOCAL_DATABASE_URL = "postgresql://nutrelia:nutrelia_local_only@localhost:55432/nutrelia";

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
