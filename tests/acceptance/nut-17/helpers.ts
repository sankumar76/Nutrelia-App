import { Prisma, type PrismaClient } from "../../../src/generated/prisma/client";

// Glue for the NUT-17 QA integration tests: row readers over the NUT-12 harness connection. Not a
// test file. Everything here reads through SQL, never through the product's own repositories, so a
// bug in the product's data layer cannot hide itself.

export interface UserRow {
  id: string;
  name: string;
  email: string;
  email_verified: boolean;
  username: string;
  display_username: string;
  role: string;
  status: string;
  consent_version: string | null;
  consent_at: Date | null;
  disclaimer_at: Date | null;
  deletion_requested_at: Date | null;
  deletion_scheduled_for: Date | null;
  created_at: Date;
}

export async function userByEmail(db: PrismaClient, email: string): Promise<UserRow | undefined> {
  const rows = await db.$queryRaw<UserRow[]>(
    Prisma.sql`SELECT * FROM app_user WHERE email = ${email}`,
  );
  return rows[0];
}

// The queries below build their per-table statement inside PostgreSQL with format(%I, %L), so no
// text is ever put into SQL by this file (unparameterised SQL is forbidden outside the harness).

const AUTH_TABLES = ["app_user", "auth_session", "auth_account", "auth_verification"] as const;

export async function count(db: PrismaClient, table: string): Promise<number> {
  if (!AUTH_TABLES.some((name) => name === table)) throw new Error("table not allowed");
  const [row] = await db.$queryRaw<{ n: number }[]>(Prisma.sql`
    SELECT (xpath('/row/c/text()', query_to_xml(
      format('SELECT count(*) AS c FROM public.%I', ${table}::text), false, true, '')))[1]::text::int AS n`);
  return row?.n ?? 0;
}

export async function counts(db: PrismaClient) {
  return {
    users: await count(db, "app_user"),
    sessions: await count(db, "auth_session"),
    accounts: await count(db, "auth_account"),
    verifications: await count(db, "auth_verification"),
  };
}

/** Every auth table's content hash, so "nothing changed" means every column of every row. */
export async function fingerprint(db: PrismaClient): Promise<string> {
  const rows = await db.$queryRaw<{ tablename: string; h: string }[]>(Prisma.sql`
    SELECT t.tablename,
           (xpath('/row/h/text()', query_to_xml(
             format('SELECT md5(coalesce(string_agg(x::text, ''|'' ORDER BY x::text), '''')) AS h FROM public.%I x', t.tablename),
             false, true, '')))[1]::text AS h
    FROM pg_tables t
    WHERE t.schemaname = 'public' AND t.tablename IN ('app_user', 'auth_session', 'auth_account', 'auth_verification')
    ORDER BY t.tablename`);
  return rows.map((row) => `${row.tablename}:${row.h}`).join(",");
}

/** How many rows, in every table of `public`, contain `needle` anywhere in their text form. */
export async function rowsContaining(db: PrismaClient, needle: string): Promise<number> {
  const [row] = await db.$queryRaw<{ n: number }[]>(Prisma.sql`
    SELECT coalesce(sum((xpath('/row/c/text()', query_to_xml(
      format('SELECT count(*) AS c FROM public.%I x WHERE x::text LIKE %L', t.tablename, ${`%${needle}%`}::text),
      false, true, '')))[1]::text::int), 0)::int AS n
    FROM pg_tables t
    WHERE t.schemaname = 'public'`);
  return row?.n ?? 0;
}
