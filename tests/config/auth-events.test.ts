import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { AUTH_EVENTS } from "../../src/server/log/auth-events";
import { nameHits, parseSource } from "../support/sentry-source";
import { readText, ROOT } from "../support/files";

// NUT-116 AC-3 (C53, #77): one prefixed constant set for the auth event names, equal to the
// architecture section 9.3 "Auth log events" catalogue. A name that is only in the set, only in the
// catalogue, or written as a literal anywhere else in src/ fails here. A new auth event is added to
// the catalogue first and then to the set (architecture 9.3).

const ARCHITECTURE = "docs/04-architecture/architecture.md";
const EVENTS_FILE = "src/server/log/auth-events.ts";
/** The names this story renamed; they must not come back as literals (AC-3). */
const RETIRED_NAMES = ["login.failed", "logout.failed"];

/** Starts the ops table that follows the auth table in section 9.3 (architecture v1.0.27 onwards). */
const OPS_TABLE_HEADING = "**Email and health log events";

/**
 * The event names of the section 9.3 auth table; a row renamed by NUT-116 yields its new name. The
 * slice ends where the ops table begins, whatever the merge order of the architecture file (C100,
 * T10): the ops names (`email.*`, `health.*`) are not auth events. A file from before v1.0.27 has
 * no ops table, so there the slice ends at section 9.4.
 */
function catalogueNames(markdown: string): string[] {
  const start = markdown.indexOf("**Auth log events");
  const opsStart = markdown.indexOf(OPS_TABLE_HEADING, start);
  const end = opsStart >= 0 ? opsStart : markdown.indexOf("### 9.4", start);
  if (start < 0 || end < 0) throw new Error("the 'Auth log events' catalogue was not found");
  const names: string[] = [];
  for (const row of markdown.slice(start, end).split("\n")) {
    const match = /^\| `([^`]+)` \| (?:info|warn|error) \|/.exec(row);
    if (match?.[1] === undefined) continue;
    const renamed = /renamed `([^`]+)` by NUT-116/.exec(row);
    names.push(renamed?.[1] ?? match[1]);
  }
  return names;
}

function productionSources(folder: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "generated") found.push(...productionSources(path));
    } else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
      found.push(path);
    }
  }
  return found;
}

/** `file:line name` for every string literal in `files` that equals one of `names`. */
function literalHits(
  files: ReadonlyArray<{ path: string; source: string }>,
  names: ReadonlySet<string>,
): string[] {
  return files.flatMap((file) =>
    nameHits(parseSource(file), names).map((hit) => `${file.path}:${String(hit.line)} ${hit.name}`),
  );
}

describe("the auth event-name set (AC-3)", () => {
  const catalogue = catalogueNames(readText(ARCHITECTURE));
  const members = Object.values(AUTH_EVENTS);

  it("reads the 13 events of the architecture catalogue", () => {
    expect(catalogue).toHaveLength(13);
    expect(new Set(catalogue).size).toBe(13);
  });

  it("holds exactly the catalogue names: none missing, none extra", () => {
    expect(members.toSorted()).toEqual(catalogue.toSorted());
  });

  it("keeps every name unique, lower-case and dotted", () => {
    expect(new Set(members).size).toBe(members.length);
    for (const name of members) expect(name).toMatch(/^[a-z]+(\.[a-z_]+)+$/);
  });

  it("renames the two faults and keeps register.failed", () => {
    expect(members).toContain("auth.login.error");
    expect(members).toContain("auth.logout.error");
    expect(members).toContain("register.failed");
    for (const retired of RETIRED_NAMES) expect(members).not.toContain(retired);
  });

  it("has no event name written as a string literal in src/ outside the set", () => {
    const root = join(ROOT, "src");
    const files = productionSources(root)
      .map((path) => ({ path: relative(ROOT, path).replaceAll("\\", "/"), source: "" }))
      .filter((file) => file.path !== EVENTS_FILE)
      .map((file) => ({ ...file, source: readFileSync(join(ROOT, file.path), "utf8") }));
    expect(files.length).toBeGreaterThan(50);
    expect(literalHits(files, new Set([...catalogue, ...RETIRED_NAMES]))).toEqual([]);
  });

  it("detects a literal, a quoted key and a template literal, and ignores a comment", () => {
    const source = [
      '// "auth.logout" in a comment',
      'logInfo("auth.logout");',
      'const key = { "register.failed": 1 };',
      "const text = `login.failed`;",
    ].join("\n");
    const hits = literalHits(
      [{ path: "src/probe.ts", source }],
      new Set(["auth.logout", "register.failed", "login.failed"]),
    );
    expect(hits).toEqual([
      "src/probe.ts:2 auth.logout",
      "src/probe.ts:3 register.failed",
      "src/probe.ts:4 login.failed",
    ]);
  });

  it("detects a catalogue name that the set lacks (reader self-test)", () => {
    const markdown = [
      "**Auth log events (x).**",
      "| `auth.one` | info | none | a | b |",
      "| `login.failed` | error | `code` | a (renamed `auth.login.error` by NUT-116 AC-3) | b |",
      "### 9.4",
    ].join("\n");
    expect(catalogueNames(markdown)).toEqual(["auth.one", "auth.login.error"]);
  });

  it("stops at the ops table, so ops events are never read as auth events (C100, T10)", () => {
    const markdown = [
      "**Auth log events (x).**",
      "| `auth.one` | info | none | a | b |",
      "| `auth.two` | warn | none | a | b |",
      "",
      "**Email and health log events (x).**",
      "| `email.outbox.write_failed` | error | none | a | b |",
      "| `health.db.failed` | error | `reason` | a | b |",
      "",
      "### 9.4",
      "| `later.row` | info | none | a | b |",
    ].join("\n");
    expect(catalogueNames(markdown)).toEqual(["auth.one", "auth.two"]);
  });
});
