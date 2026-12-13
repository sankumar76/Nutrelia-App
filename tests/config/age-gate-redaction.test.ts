import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT } from "../support/files";

// NUT-19 AC-7 (NFR-04): the date of birth is never logged, reported or echoed. This is the source
// half of the check; the runtime half (captured output of real registrations, and the action's
// results) is in tests/integration/age-gate.test.ts and src/actions/auth.test.ts.

function read(path: string): string {
  return readFileSync(join(ROOT, path), "utf8");
}

function filesIn(directory: string, extension: RegExp): string[] {
  return readdirSync(join(ROOT, directory))
    .filter((name) => extension.test(name) && !/\.test\./.test(name))
    .map((name) => `${directory}/${name}`);
}

/** Everything on the register path, in the browser and on the server. */
const REGISTER_PATH = [
  "src/actions/auth.ts",
  "src/server/services/auth-service.ts",
  "src/server/auth/registration.ts",
  "src/server/auth/auth.ts",
  ...filesIn("src/components/auth", /\.tsx?$/),
];

describe("AC-7: nothing on the register path logs or reports", () => {
  it.each(REGISTER_PATH)("%s has no console call, Sentry call or custom reporter", (path) => {
    const source = read(path);
    expect(source).not.toMatch(/\bconsole\.\w+\(/);
    expect(source).not.toMatch(/captureException|captureMessage|Sentry\./);
  });

  it("the only server log calls pass fixed codes and reasons, never a value", () => {
    for (const path of REGISTER_PATH.filter((entry) => entry.startsWith("src/server"))) {
      for (const call of read(path).matchAll(/logError\(([^)]*)\)/g)) {
        expect(call[1] ?? "", `${path}: ${call[0]}`).not.toMatch(/dateOfBirth|birth|input|body/i);
      }
    }
  });

  it("the logger's field list has no free-text field a date could ride in", () => {
    const names = [...read("src/server/log/log-event.ts").matchAll(/readonly (\w+)\??:/g)].map(
      (match) => match[1],
    );
    expect(names.sort()).toEqual(["code", "reason", "status"]);
  });

  it("the profile hook throws an error with no cause and no database message", () => {
    const hook = read("src/server/auth/registration.ts");
    expect(hook).toMatch(/catch \{\s*throw new Error\("profile write failed"\)/);
    expect(hook).not.toMatch(/cause:/);
  });

  it("src/lib/age.ts holds no message text and no clock (NFR-10, AS-SM-03)", () => {
    const age = read("src/lib/age.ts");
    expect(age).not.toMatch(/new Date\(|Date\.now|Intl\./);
    expect(age).not.toMatch(/Nutrelia is for|Enter a valid/);
  });

  it("no date library was added for the age rule", () => {
    const manifest = read("package.json");
    expect(manifest).not.toMatch(/"(date-fns|dayjs|moment|luxon|js-joda)"/);
  });

  it("the date of birth is never read back in this story: no query selects it", () => {
    for (const path of [
      ...filesIn("src/server/repositories", /\.ts$/),
      "src/server/auth/guards.ts",
    ]) {
      expect(read(path), path).not.toMatch(/date_?of_?birth/i);
    }
  });

  // The Sentry half of AC-7 is dormant in Sprint 1: Sentry arrives with STORY-01.08 (S2). The
  // `beforeSend` check below becomes an AC of that story (PO 14730, architecture OQ-7).
  it.todo("Sentry beforeSend drops request bodies, so no date of birth can be reported");
});
