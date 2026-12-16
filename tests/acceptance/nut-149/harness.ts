import { randomBytes } from "node:crypto";
import pg from "pg";
import { adminUrl } from "../../integration/setup";

// NUT-149 QA harness: plain `pg` connections for everything the assertions must not depend on Prisma for,
// and for the role and database set-up that needs quoted identifiers (the raw-SQL guard, D-018, keeps
// Prisma.raw out of this folder; `pg.escapeIdentifier` and `pg.escapeLiteral` quote correctly instead).

export const hex = (bytes = 5): string => randomBytes(bytes).toString("hex");

export interface UrlParts {
  readonly database?: string;
  readonly user?: string;
  readonly password?: string;
  /** A libpq startup `options` value, e.g. `-c TimeZone=Asia/Kolkata`. */
  readonly options?: string;
}

/** The admin URL with the given database, role or startup option swapped in. */
export function urlWith(parts: UrlParts): string {
  const url = new URL(adminUrl());
  if (parts.database !== undefined) url.pathname = `/${parts.database}`;
  if (parts.user !== undefined) url.username = parts.user;
  if (parts.password !== undefined) url.password = parts.password;
  if (parts.options !== undefined) url.searchParams.set("options", parts.options);
  return url.toString();
}

export async function withClient<T>(
  url: string,
  run: (client: pg.Client) => Promise<T>,
): Promise<T> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

export const withAdmin = <T>(run: (client: pg.Client) => Promise<T>): Promise<T> =>
  withClient(adminUrl(), run);

/** `SHOW TIME ZONE` on a fresh connection. */
export async function showZone(url: string): Promise<string> {
  return withClient(url, async (client) => {
    const result = await client.query<{ TimeZone: string }>("SHOW TIME ZONE");
    return result.rows[0]?.TimeZone ?? "";
  });
}

/** The stored entries (`Name=value`) of the connected database for every role (`setrole = 0`). */
export async function storedEntries(url: string): Promise<string[]> {
  return withClient(url, async (client) => {
    const result = await client.query<{ setconfig: string[] }>(
      `SELECT setconfig FROM pg_db_role_setting
       WHERE setdatabase = (SELECT oid FROM pg_database WHERE datname = current_database()) AND setrole = 0`,
    );
    return result.rows.flatMap((row) => row.setconfig);
  });
}

/** Every `timezone` entry in `pg_db_role_setting`, whatever database or role it belongs to (the loose query). */
export async function looseTimezoneEntries(url: string): Promise<string[]> {
  return withClient(url, async (client) => {
    const result = await client.query<{ entry: string }>(
      `SELECT e AS entry FROM pg_db_role_setting, unnest(setconfig) AS e WHERE lower(e) LIKE 'timezone=%'`,
    );
    return result.rows.map((row) => row.entry);
  });
}

export interface Verdict {
  readonly ok: boolean;
  /** Which check rejected the database: the effective zone or the stored default. */
  readonly step?: "effective" | "stored";
  readonly detail: string;
}

/**
 * The QA oracle for "sessions are UTC, enforced": the zone a new session reports is exactly `UTC` AND the
 * database itself stores exactly one `timezone=UTC` entry (scoped to this database and `setrole = 0`).
 */
export async function assertEnforced(url: string): Promise<Verdict> {
  const effective = await showZone(url);
  if (effective !== "UTC")
    return { ok: false, step: "effective", detail: `SHOW TIME ZONE = ${effective}` };
  const timezoneEntries = (await storedEntries(url)).filter((entry) => /^timezone=/iu.test(entry));
  if (timezoneEntries.length !== 1 || timezoneEntries[0]?.replace(/^[^=]+=/u, "") !== "UTC") {
    return { ok: false, step: "stored", detail: `stored = ${JSON.stringify(timezoneEntries)}` };
  }
  return { ok: true, detail: `effective UTC, stored ${timezoneEntries[0]}` };
}

export async function createRole(name: string, password: string): Promise<void> {
  await withAdmin((admin) =>
    admin.query(
      `CREATE ROLE ${pg.escapeIdentifier(name)} LOGIN PASSWORD ${pg.escapeLiteral(password)}`,
    ),
  );
}

export async function dropRole(name: string): Promise<void> {
  await withAdmin((admin) => admin.query(`DROP ROLE IF EXISTS ${pg.escapeIdentifier(name)}`));
}

export async function createDatabaseNamed(name: string, owner?: string): Promise<void> {
  const ownerClause = owner === undefined ? "" : ` OWNER ${pg.escapeIdentifier(owner)}`;
  await withAdmin((admin) =>
    admin.query(`CREATE DATABASE ${pg.escapeIdentifier(name)}${ownerClause}`),
  );
}

export async function dropDatabaseNamed(name: string): Promise<void> {
  await withAdmin((admin) =>
    admin.query(`DROP DATABASE IF EXISTS ${pg.escapeIdentifier(name)} WITH (FORCE)`),
  );
}

export const q = pg.escapeIdentifier;
export const lit = pg.escapeLiteral;
