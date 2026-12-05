import { Prisma, type PrismaClient } from "../../src/generated/prisma/client.ts";

/**
 * Synthetic demo data for the preview and for CI (D-005, NFR-20): made-up names, emails on
 * `example.test` only. Must stay idempotent: use upserts or `ON CONFLICT DO NOTHING`, never a bare
 * insert, because every Vercel build runs it again against the same database.
 *
 * Empty in STORY-01.02: no tables exist yet, so it only proves the connection works. The demo
 * accounts arrive with STORY-02.02.
 */
export async function seedPreview(db: PrismaClient): Promise<void> {
  await db.$queryRaw(Prisma.sql`SELECT 1`);
}
