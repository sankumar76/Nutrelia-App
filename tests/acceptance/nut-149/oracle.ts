// NUT-149 QA oracle: the expected facts, written independently of the developer's tests and of `src/`.
// Source: Jira NUT-149 AC-1..AC-5, architecture 5.3 "Database time zone" (v1.0.17), PO ruling 8.6.

/** AC-1: the one statement the migration holds (comment lines aside). */
export const EXPECTED_STATEMENT =
  "DO $$ BEGIN EXECUTE format('ALTER DATABASE %I SET timezone TO %L', current_database(), 'UTC'); END $$;";

export const MIGRATION_FOLDER = /^\d{14}_database_timezone_utc$/u;

/** Newest migration folder on master before this story (`_profile`). */
export const PREVIOUS_NEWEST_TIMESTAMP = "20261213051221";

export interface Instant {
  readonly label: string;
  readonly iso: string;
}

/** Each instant moves if the session zone is not UTC (see the test design, section 5). */
export const INSTANTS: readonly Instant[] = [
  { label: "epoch", iso: "1970-01-01T00:00:00.000Z" },
  { label: "before epoch", iso: "1969-12-31T23:59:59.999Z" },
  { label: "LA spring-forward gap", iso: "2026-03-08T02:30:00.000Z" },
  { label: "LA fall-back ambiguous hour", iso: "2026-11-01T01:30:00.000Z" },
  { label: "London spring-forward gap", iso: "2026-03-29T01:30:00.000Z" },
  { label: "Kolkata local midnight", iso: "2026-12-31T18:30:00.000Z" },
  { label: "Kiritimati +14:00", iso: "2026-12-15T10:00:00.000Z" },
  { label: "leap day", iso: "2028-02-29T12:00:00.000Z" },
  { label: "millisecond low", iso: "2026-12-15T12:00:00.001Z" },
  { label: "day end", iso: "2026-12-15T23:59:59.999Z" },
  { label: "2038 32-bit boundary", iso: "2038-01-19T03:14:07.999Z" },
];

/** Cutoffs for the `lt` boundary (AC3-02): the DEF-015 value, a gap instant and a Kolkata midnight. */
export const CUTOFFS: readonly string[] = [
  "2026-12-04T12:00:00.000Z",
  "2026-03-08T02:30:00.000Z",
  "2026-12-31T18:30:00.000Z",
];

/**
 * Guard black box (AC4-01..AC4-07): one entry per seeded file. `text` is what the file holds; every
 * entry of `MUST_FAIL` must make a guard that scans the file's folder fail, every entry of `MUST_PASS`
 * must not. Built from parts where the text would otherwise match a repository search for it.
 */
export interface SeededFile {
  readonly path: string;
  readonly text: string;
}

export const MUST_FAIL: readonly SeededFile[] = [
  { path: "src/server/zz-f01a.ts", text: "const q = `SET TIME ZONE 'UTC'`;\n" },
  { path: "src/server/zz-f01b.ts", text: "const q = `set time zone 'Asia/Kolkata'`;\n" },
  { path: "src/server/zz-f01c.ts", text: "const q = `Set Time Zone 'UTC'`;\n" },
  { path: "src/server/zz-f01d.ts", text: "const q = `SET   TIME   ZONE 'UTC'`;\n" },
  { path: "src/server/zz-f01e.ts", text: "const q = `SET\tTIME\tZONE 'UTC'`;\n" },
  { path: "src/server/zz-f01f.ts", text: "const q = `SET\n  TIME\n  ZONE 'UTC'`;\n" },
  { path: "src/server/zz-f01g.ts", text: "const q = `SET\r\n  TIME\r\n  ZONE 'UTC'`;\r\n" },
  { path: "src/components/zz-f02a.tsx", text: "export const q = `SET timezone TO 'UTC'`;\n" },
  { path: "src/components/zz-f02b.tsx", text: "export const q = `SET TIMEZONE = 'UTC'`;\n" },
  { path: "src/components/zz-f02c.tsx", text: "export const q = `set TimeZone to 'x'`;\n" },
  { path: "prisma/zz-f02d.sql", text: "ALTER DATABASE x SET timezone TO 'UTC';\n" },
  { path: "prisma/zz-f02e.sql", text: "ALTER ROLE x SET timezone TO 'UTC';\n" },
  {
    path: "prisma/migrations/20261216000000_zz_other/migration.sql",
    text: "DO $$ BEGIN EXECUTE format('ALTER DATABASE %I SET timezone TO %L', current_database(), 'UTC'); END $$;\n",
  },
  {
    path: "scripts/zz-f03a.mjs",
    text: "await c.query(\"SELECT set_config('timezone', 'UTC', false)\");\n",
  },
  {
    path: "scripts/zz-f03b.mjs",
    text: "await c.query(\"SELECT set_config( 'TimeZone' , $1 , true )\");\n",
  },
  {
    path: "scripts/zz-f03c.mjs",
    text: "await c.query(\"SELECT SET_CONFIG('TIMEZONE', 'x', false)\");\n",
  },
  {
    path: "scripts/zz-f04a.sh",
    text: "export URL='postgresql://u:p@h/db?options=-c%20TimeZone%3DUTC'\n",
  },
  {
    path: "scripts/zz-f04b.sh",
    text: "export URL='postgresql://u:p@h/db?options=-c+timezone=UTC'\n",
  },
  {
    path: "scripts/zz-f04c.sh",
    text: "export URL='postgresql://u:p@h/db?x=1&options=--timezone%3DAsia%2FKolkata'\n",
  },
  { path: "scripts/zz-f04d.sh", text: "export URL='postgresql://u:p@h/db?TimeZone=UTC'\n" },
  { path: "scripts/zz-f04e.sh", text: "export URL='postgresql://u:p@h/db?x=1&TimeZone=UTC'\n" },
  { path: "scripts/zz-f04f.mjs", text: 'new Client({ options: "-c TimeZone=UTC" });\n' },
  { path: "scripts/zz-f04g.mjs", text: "new Client({ options: '-c timezone=UTC' });\n" },
  { path: "scripts/zz-f04h.ps1", text: '$env:PGOPTIONS = "-c TimeZone=UTC"\n' },
  { path: "scripts/zz-f04i.ps1", text: '$env:PGTZ = "UTC"\n' },
  { path: "src/a/b/c/d/zz-f07.ts", text: "export const q = 'SET TIME ZONE UTC';\n" },
  { path: "src/server/zz-f05a.ts", text: "const q = `SET LOCAL TIME ZONE 'UTC'`;\n" },
  { path: "src/server/zz-f05b.ts", text: "const q = `SET SESSION TIME ZONE 'UTC'`;\n" },
  { path: "src/server/zz-f05c.ts", text: "const q = `SET LOCAL timezone TO 'UTC'`;\n" },
  { path: "src/server/zz-f05d.ts", text: "const q = `RESET TIME ZONE`;\n" },
  { path: "src/server/zz-f05e.ts", text: "const q = `RESET timezone`;\n" },
  // DEF-029 (NUT-152): spellings the first version of the guard missed; fixed in e786450.
  { path: "src/server/zz-d1.ts", text: 'new Client({ options: "--timezone=UTC" });\n' },
  { path: "src/server/zz-d1b.ts", text: "new Client({ options: '--Timezone=Asia/Kolkata' });\n" },
  { path: "src/server/zz-d2a.ts", text: "const q = `SET \"TimeZone\" TO 'UTC'`;\n" },
  { path: "prisma/zz-d2b.sql", text: "ALTER DATABASE x SET \"timezone\" TO 'UTC';\n" },
  { path: "src/server/zz-d3a.ts", text: "const q = `SET /* note */ TIME ZONE 'UTC'`;\n" },
  { path: "src/server/zz-d3b.ts", text: "const q = `SET LOCAL /* note */ timezone TO 'UTC'`;\n" },
  {
    path: "scripts/zz-d4a.mjs",
    text: "await c.query(\"SELECT set_config($1, 'UTC', false)\", [name]);\n",
  },
  {
    path: "scripts/zz-d4b.mjs",
    text: "await c.query(`SELECT set_config(${name}, 'UTC', true)`);\n",
  },
  {
    path: "scripts/zz-d4c.mjs",
    text: "await c.query(\"SELECT set_config(E'timezone', 'UTC', true)\");\n",
  },
  // The allowed migration edited to carry a second zone statement (path allowed, content not).
  {
    path: "prisma/migrations/__ALLOWED__/migration.sql",
    text: "__STATEMENT__\nSET TIME ZONE 'Asia/Kolkata';\n",
  },
];

export const MUST_PASS: readonly SeededFile[] = [
  {
    path: "src/server/zz-p01.ts",
    text: "new Intl.DateTimeFormat('en', { timeZone: 'UTC' });\nexport function todayInZone(timeZone: string) { return timeZone; }\n",
  },
  {
    path: "src/components/zz-p02.tsx",
    text: "export const A = () => <Select options={items} />;\nconst options = { a: 1 };\nconst b = { options: [] };\n",
  },
  {
    path: "prisma/zz-p03.sql",
    text: "ALTER TABLE t ALTER COLUMN c SET NOT NULL;\nSET search_path TO public;\nSET statement_timeout = 0;\n",
  },
  {
    path: "scripts/zz-p04.mjs",
    text: "// offset time zone; reset the form\nconst q = \"SELECT created_at AT TIME ZONE 'UTC' FROM t\";\n",
  },
  { path: "prisma/zz-p05.prisma", text: 'model Z { timeZone String? @map("time_zone") }\n' },
  // DEF-029 item 5: a JSX prop with a string value is not a connection parameter.
  { path: "src/components/zz-p06.tsx", text: 'export const A = () => <Select options="a" />;\n' },
  // Outside the scanned roots: tests, e2e and docs may name anything.
  { path: "tests/zz-allowed.test.ts", text: "const q = `SET TIME ZONE 'UTC'`;\n" },
  {
    path: "e2e/zz.spec.ts",
    text: "const u = 'postgresql://h/db?options=-c%20TimeZone%3DAsia%2FKolkata';\n",
  },
  { path: "docs/zz.md", text: "Use PGTZ=UTC and SET TIME ZONE in notes.\n" },
];

/** AC4-09: a second file in the allowed folder carries the statement; it must fail and be named. */
export const SECOND_FILE_IN_ALLOWED_FOLDER: SeededFile = {
  path: "prisma/migrations/__ALLOWED__/zz-extra.sql",
  text: "__STATEMENT__\n",
};
