import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, readText } from "../support/files";

// Guard for DEF-044 (NUT-225): `fullyParallel` runs the spec files in different workers against ONE
// database, and `withOutboxDb` (e2e/support/outbox-db.ts, once with `clearOutbox` / `seedOutbox`)
// works on that shared `email_outbox` table. Two NUT-98 QA specs used them and cleared each other's rows, which kept
// `master` red. A spec that needs outbox rows owns a scratch database (`createScratch()` in
// e2e/support/qa-nut13.ts) and clears and seeds through it. A spec may use the shared-database helpers
// only if it is on this list, with the reason it cannot race.

// The list is empty since NUT-117: every sign-up mails a link into the shared table, so clearing it
// would delete a link another spec is waiting for. e2e/support/verification.ts reads the shared table
// by its own recipient's address only, and never deletes (checked below).
const SHARED_DATABASE_ALLOWED: Readonly<Record<string, string>> = {};

/** The helpers that act on the one shared `DATABASE_URL`. */
const SHARED_OUTBOX_HELPER = /\b(?:clearOutbox|seedOutbox|withOutboxDb)\b/;

function specFiles(directory: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(join(ROOT, directory))) {
    const path = `${directory}/${entry}`;
    if (statSync(join(ROOT, path)).isDirectory()) found.push(...specFiles(path));
    else if (/\.spec\.ts$/.test(path)) found.push(path);
  }
  return found;
}

describe("e2e specs do not share the outbox table across workers (DEF-044)", () => {
  it("only the listed specs use the shared-database outbox helpers", () => {
    const users = specFiles("e2e").filter((path) => SHARED_OUTBOX_HELPER.test(readText(path)));
    expect(users.toSorted()).toEqual(Object.keys(SHARED_DATABASE_ALLOWED).toSorted());
  });

  it("every allowed spec still has a stated reason", () => {
    for (const [path, reason] of Object.entries(SHARED_DATABASE_ALLOWED)) {
      expect(reason.length, path).toBeGreaterThan(20);
    }
  });

  it("no helper deletes rows of the shared mailbox table", () => {
    for (const path of ["e2e/support/outbox-db.ts", "e2e/support/verification.ts"]) {
      expect(readText(path), path).not.toMatch(/emailOutbox\.delete|TRUNCATE/);
    }
  });

  it("NUT-13 mailbox spec owns a scratch database (its servers start from it)", () => {
    const text = readText("e2e/nut-13-dev-outbox.spec.ts");
    expect(text).toMatch(/\bcreateScratch\(\)/);
    expect(text).toMatch(/scratch\(\)\.server\(/);
    expect(text).toMatch(/started\?\.drop\(\)/);
  });

  it.each(["e2e/nut-98-qa-dev-gate.spec.ts", "e2e/nut-98-qa-dev-render.spec.ts"])(
    "%s owns a scratch database for its server and its rows",
    (path) => {
      const text = readText(path);
      expect(text).toMatch(/\bcreateScratch\(\)/);
      // The overrides win over the main server's environment, so the server reads the scratch rows.
      expect(text).toMatch(/DATABASE_URL:\s*scratch\.url/);
      expect(text).toMatch(/DATABASE_URL_UNPOOLED:\s*scratch\.url/);
      expect(text).toMatch(/scratch\??\.drop\(\)/);
    },
  );

  // Sensitivity: the pattern must flag each helper, or the guard above proves nothing.
  it.each([
    'import { clearOutbox, recentUtc } from "./support/outbox-db";',
    "await seedOutbox([row]);",
    "await withOutboxDb((db) => db.emailOutbox.count());",
  ])("the pattern flags %s", (source) => {
    expect(SHARED_OUTBOX_HELPER.test(source)).toBe(true);
  });
  it.each([
    'import { recentUtc, shownUtc } from "./support/outbox-db";',
    "await scratch.clear();",
    "await scratch.seed([row]);",
  ])("the pattern leaves %s alone", (source) => {
    expect(SHARED_OUTBOX_HELPER.test(source)).toBe(false);
  });
});
