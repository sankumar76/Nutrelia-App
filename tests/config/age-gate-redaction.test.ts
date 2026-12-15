import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, readJson } from "../support/files";
import { sentryContractProblems, type Repository } from "../support/sentry-contract";
import type { SourceFile } from "../support/sentry-source";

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
    // NUT-97 adds `key_type` (a fixed key-type word); it is typed as the enum, so it holds no value.
    expect(names.sort()).toEqual(["code", "key_type", "reason", "status"]);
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
});

// The Sentry half of AC-7 (NFR-04, C54 (a), GitHub #82, NUT-19). This is the repository check; the
// detector it runs, and its failing fixtures for every rule, are in tests/config/sentry-contract.test.ts.
// Architecture section 8 "Sentry contract" (rules T1 to T8) is the contract. No `@sentry/*` package
// exists yet, so the check is dormant and passes (T1); it fails the moment Sentry appears without
// the contract. STORY-01.08 owns the runtime proof (C54 (b)): this is a source-level tripwire only.

const SOURCE_FILE = /\.(c|m)?(t|j)sx?$/;
const TEST_FILE = /\.test\./;
/** Directories without hand-written source, never entered during the walk (PRF-01). */
const SKIPPED_DIRECTORIES = new Set(["generated", "node_modules"]);
const RUNTIME_PROOF = "tests/integration/sentry-envelope.test.ts";
const FAILURE_MESSAGE =
  'Sentry is present without the architecture section 8 "Sentry contract" controls (rules T1 to T8, ' +
  "NFR-04, GitHub #82). Fix each problem listed; merge only with the STORY-01.08 runtime test (C54 (b)).";

/** Non-test source files below `directory`, as forward-slash paths; prunes SKIPPED_DIRECTORIES. */
function sourcePaths(directory: string): string[] {
  return readdirSync(join(ROOT, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) return SKIPPED_DIRECTORIES.has(entry.name) ? [] : sourcePaths(path);
    return SOURCE_FILE.test(entry.name) && !TEST_FILE.test(entry.name) ? [path] : [];
  });
}

/** What the tripwire scans: `src/` and the source files in the repository root (Next.js configs). */
function sentryCandidateFiles(): SourceFile[] {
  const rootFiles = readdirSync(ROOT, { withFileTypes: true })
    .filter((entry) => entry.isFile() && SOURCE_FILE.test(entry.name))
    .map((entry) => entry.name);
  return [...sourcePaths("src"), ...rootFiles].map((path) => ({ path, source: read(path) }));
}

function repositorySnapshot(): Repository {
  return {
    manifest: readJson("package.json"),
    lock: existsSync(join(ROOT, "package-lock.json")) ? readJson("package-lock.json") : undefined,
    files: sentryCandidateFiles(),
    runtimeProof: existsSync(join(ROOT, RUNTIME_PROOF)) ? read(RUNTIME_PROOF) : undefined,
  };
}

describe("AC-7 (Sentry half, C54 (a)): the Sentry contract tripwire", () => {
  it("any Sentry in the repository follows architecture section 8 (T1 to T8)", () => {
    expect(sentryContractProblems(repositorySnapshot()), FAILURE_MESSAGE).toEqual([]);
  });

  it("the failure message points to section 8 and never to sendDefaultPii", () => {
    expect(FAILURE_MESSAGE).toContain('architecture section 8 "Sentry contract"');
    expect(FAILURE_MESSAGE).not.toMatch(/sendDefaultPii/);
  });
});
