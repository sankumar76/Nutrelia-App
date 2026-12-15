import { describe, expect, it } from "vitest";
import { filesUnder, readText } from "../support/files";

// STORY-01.12 AC-4 (C41, architecture section 5.3 "Database time zone"). The database default is UTC
// and nothing may change it per session: a zone set in application, seed or script code would make
// every `timestamptz` the query builder writes or compares depend on that code path. Tests may still
// open a zoned session on purpose (DEF-015 does), so only `src/`, `prisma/` and `scripts/` are scanned.
// The scan is a text scan, not a parser: a comment in those folders that quotes a pattern fails too,
// and SQL built at run time is out of its reach (the raw-SQL allow-list in nut-12-config.test.ts
// keeps such SQL out of these folders).

/** What a session-zone change looks like in source: SQL statements, connection parameters, environment. */
const SESSION_ZONE_PATTERNS: readonly { readonly name: string; readonly pattern: RegExp }[] = [
  { name: "SET TIME ZONE", pattern: /\bSET\s+(?:SESSION\s+|LOCAL\s+)?TIME\s+ZONE\b/iu },
  { name: "SET timezone", pattern: /\bSET\s+(?:SESSION\s+|LOCAL\s+)?TIMEZONE\b/iu },
  { name: "RESET time zone", pattern: /\bRESET\s+(?:TIME\s+ZONE|TIMEZONE)\b/iu },
  { name: "set_config('timezone'", pattern: /\bset_config\s*\(\s*['"]timezone['"]/iu },
  // A startup option (`?options=-c TimeZone=...`), a `-c timezone=` flag or a `TimeZone=` DSN key.
  // `options={...}` is a JSX prop, not a connection parameter.
  { name: "options= connection parameter", pattern: /\boptions=(?!\{)/iu },
  {
    name: "TimeZone connection parameter",
    pattern: /-c\s*time_?zone\s*=|[?&;]time_?zone=/iu,
  },
  // The DSN key keeps its spelling, so it is matched case-sensitively: `timeZone = ...` is an identifier.
  { name: "TimeZone connection parameter", pattern: /\bTimeZone=/u },
  // libpq environment variables that set the zone or pass startup options.
  { name: "PGTZ / PGOPTIONS", pattern: /\bPG(?:TZ|OPTIONS)\b/iu },
];

/** The one file that may name the setting: the migration that stores the database default. */
const DATABASE_DEFAULT_MIGRATION =
  /^prisma\/migrations\/\d{14}_database_timezone_utc\/migration\.sql$/u;

/** The exact statement architecture section 5.3 puts in that migration (AC-1: the file holds only this). */
const DATABASE_DEFAULT_STATEMENT =
  "DO $$ BEGIN EXECUTE format('ALTER DATABASE %I SET timezone TO %L', current_database(), 'UTC'); END $$;";

/** Names of the patterns that match `text`; empty for clean source. */
function sessionZoneViolations(text: string): string[] {
  return [
    ...new Set(
      SESSION_ZONE_PATTERNS.filter(({ pattern }) => pattern.test(text)).map(({ name }) => name),
    ),
  ];
}

const SCANNED_ROOTS = ["src", "prisma", "scripts"] as const;
/** Everything is text except these; a new script type (.ps1, .sh, .mjs) is scanned without an edit. */
const BINARY_FILES = /\.(?:png|jpe?g|gif|webp|avif|ico|svg|woff2?|ttf|otf|eot|pdf|zip|gz)$/iu;
/** Far fewer files than the repository holds: an empty or half-read scan is a failure, not a pass. */
const MINIMUM_SCANNED_FILES = 50;

function scannedFiles(): string[] {
  return SCANNED_ROOTS.flatMap(filesUnder).filter(
    (path) => !BINARY_FILES.test(path) && !path.startsWith("src/generated/"),
  );
}

/** The SQL of a migration file: `--` comment lines (Prisma header, notes) are not statements. */
function statementOf(sql: string): string {
  return sql
    .split(/\r?\n/u)
    .filter((line) => !line.trimStart().startsWith("--"))
    .join("\n")
    .trim();
}

/** True for the one migration file, and only while it holds exactly the database-default statement. */
function isDatabaseDefaultMigration(path: string): boolean {
  return (
    DATABASE_DEFAULT_MIGRATION.test(path) &&
    statementOf(readText(path)) === DATABASE_DEFAULT_STATEMENT
  );
}

describe("AC-4 no code changes the session time zone", () => {
  it("AC-4 no file in src/, prisma/ or scripts/ sets a session zone (the stored database default aside)", () => {
    const hits = scannedFiles()
      .filter((path) => !isDatabaseDefaultMigration(path))
      .map((path) => ({ path, found: sessionZoneViolations(readText(path)) }))
      .filter(({ found }) => found.length > 0);
    expect(hits).toEqual([]);
  });

  it("AC-4 the exemption names a real file: exactly one migration, holding only the database-default statement", () => {
    const migrations = scannedFiles().filter((path) => DATABASE_DEFAULT_MIGRATION.test(path));
    expect(migrations).toHaveLength(1);
    expect(migrations.filter(isDatabaseDefaultMigration)).toEqual(migrations);
  });

  it("AC-4 the same statement edited, or in another file, is not exempt", () => {
    const migration = scannedFiles().find((path) => DATABASE_DEFAULT_MIGRATION.test(path)) ?? "";
    expect(migration).not.toBe("");
    // The exemption is the path plus the exact text, so extra SQL in the file leaves nothing exempt.
    const edited = `${DATABASE_DEFAULT_STATEMENT}\nSET TIME ZONE 'Asia/Kolkata';`;
    expect(edited.trim()).not.toBe(DATABASE_DEFAULT_STATEMENT);
    expect(sessionZoneViolations(edited)).toContain("SET TIME ZONE");
    // Another path holding the exact statement does not match the exempt path.
    expect(
      DATABASE_DEFAULT_MIGRATION.test("prisma/migrations/20261216000000_other/migration.sql"),
    ).toBe(false);
    expect(DATABASE_DEFAULT_MIGRATION.test(migration.replace("migration.sql", "extra.sql"))).toBe(
      false,
    );
    expect(sessionZoneViolations(DATABASE_DEFAULT_STATEMENT)).toContain("SET timezone");
  });

  it("the scan reads what it is meant to: a floor on the file count and known files from each root", () => {
    const paths = scannedFiles();
    expect(paths.length).toBeGreaterThan(MINIMUM_SCANNED_FILES);
    expect(paths).toContain("prisma/schema.prisma");
    expect(paths).toContain("src/server/db.ts");
    expect(paths).toContain("src/lib/dates.ts");
    expect(paths.some((path) => path.startsWith("prisma/seed/"))).toBe(true);
    expect(paths.some((path) => path.endsWith("/migration.sql"))).toBe(true);
    expect(paths.some((path) => path.startsWith("scripts/"))).toBe(true);
    expect(paths.some((path) => path.startsWith("src/generated/"))).toBe(false);
  });

  describe("the guard fails on a fixture string (its own failing example, not edited source)", () => {
    it.each([
      ["SET TIME ZONE statement", "SET TIME ZONE 'Asia/Kolkata';", "SET TIME ZONE"],
      ["SET TIME ZONE in lower case", "set time zone 'Asia/Kolkata'", "SET TIME ZONE"],
      ["SET TIME ZONE across lines", "SET\n  TIME\r\n  ZONE 'UTC'", "SET TIME ZONE"],
      ["SET LOCAL TIME ZONE statement", "set local time zone 'UTC'", "SET TIME ZONE"],
      ["SET SESSION TIME ZONE statement", "SET SESSION TIME ZONE 'UTC'", "SET TIME ZONE"],
      ["SET timezone statement", "SET timezone TO 'UTC';", "SET timezone"],
      ["SET TimeZone with equals", "set TimeZone = 'x'", "SET timezone"],
      ["SET LOCAL timezone statement", "SET LOCAL timezone TO 'UTC'", "SET timezone"],
      ["ALTER ROLE ... SET timezone", "ALTER ROLE app SET timezone = 'UTC'", "SET timezone"],
      ["RESET TIME ZONE statement", "RESET TIME ZONE;", "RESET time zone"],
      ["RESET timezone statement", "reset timezone", "RESET time zone"],
      ["set_config call", "SELECT set_config('timezone', 'UTC', false)", "set_config('timezone'"],
      [
        "set_config call in other case",
        "SET_CONFIG( 'TimeZone' , $1 , true )",
        "set_config('timezone'",
      ],
      [
        "options startup parameter in a URL",
        "postgresql://u:p@h/db?options=-c%20TimeZone%3DUTC",
        "options= connection parameter",
      ],
      [
        "options in the middle of a query string",
        "postgresql://u:p@h/db?sslmode=require&options=--search_path%3Dx",
        "options= connection parameter",
      ],
      [
        "options built by concatenation",
        'url + "options=-c TimeZone"',
        "options= connection parameter",
      ],
      [
        "TimeZone as a URL parameter",
        "postgresql://u:p@h/db?TimeZone=UTC",
        "TimeZone connection parameter",
      ],
      ["-c timezone flag", 'options: "-c timezone=UTC"', "TimeZone connection parameter"],
      ["TimeZone DSN key", "host=h dbname=d TimeZone=UTC", "TimeZone connection parameter"],
      ["PGTZ environment variable", "PGTZ=UTC node prisma/seed/index.ts", "PGTZ / PGOPTIONS"],
      ["PGOPTIONS environment variable", 'PGOPTIONS="-c TimeZone=UTC"', "PGTZ / PGOPTIONS"],
    ])("AC-4 flags %s", (_label, fixture, expected) => {
      expect(sessionZoneViolations(fixture)).toContain(expected);
    });

    it.each([
      ["the Intl time zone option", 'new Intl.DateTimeFormat("en-CA", { timeZone: "UTC" })'],
      ["a camelCase variable", "const timeZone = profile.timeZone;"],
      ["a function that takes a zone", "export function todayInZone(timeZone: string) {}"],
      ["the column mapping", 'timeZone String? @map("time_zone")'],
      ["a JSX prop on a select", "<Select options={units} />"],
      ["an options object", "const options = { a: 1 }; call({ options: [] });"],
      ["an unrelated SET", "SET NOT NULL; SET search_path TO public; SET statement_timeout = 0"],
      ["a comment about the zone", "// the database default is UTC (STORY-01.12)"],
      ["a timestamptz type", "created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP"],
      ["an AT TIME ZONE conversion", "SELECT created_at AT TIME ZONE 'UTC' FROM email_outbox"],
      ["prose", "offset time zone; reset the form"],
    ])("AC-4 does not flag %s", (_label, source) => {
      expect(sessionZoneViolations(source)).toEqual([]);
    });
  });
});
