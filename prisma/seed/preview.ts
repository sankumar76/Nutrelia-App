import { Prisma, type PrismaClient } from "../../src/generated/prisma/client.ts";
import { seedDemoAccounts } from "./demo-accounts.ts";

/**
 * Synthetic demo data for the preview and for CI (D-005, NFR-20): made-up names, emails on
 * `example.test` only. Must stay idempotent: use upserts or `ON CONFLICT DO NOTHING`, never a bare
 * insert, because every Vercel build runs it again against the same database.
 *
 * Since STORY-02.02 it also creates the two demo accounts, when it is given their password. The
 * caller (`index.ts`) decides that after the environment guard and never passes a password where
 * the guard refused.
 */
export async function seedPreview(
  db: PrismaClient,
  options: { readonly demoPassword?: string | undefined } = {},
): Promise<void> {
  await db.$queryRaw(Prisma.sql`SELECT 1`);
  if (options.demoPassword !== undefined) await seedDemoAccounts(db, options.demoPassword);
}
