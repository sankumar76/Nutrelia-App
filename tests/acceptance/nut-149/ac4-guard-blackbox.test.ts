import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ROOT } from "../../support/files";
import {
  EXPECTED_STATEMENT,
  MIGRATION_FOLDER,
  MUST_FAIL,
  MUST_PASS,
  SECOND_FILE_IN_ALLOWED_FOLDER,
  type SeededFile,
} from "./oracle";

// NUT-149 QA, AC-4 (test design AC4-01 .. AC4-10, AC4-13). The developer's guard
// (`tests/config/session-zone-guard.test.ts`) is run as a black box in a scratch copy of the repository
// (src, prisma, scripts, the guard and its one support file; `node_modules` is a junction). Seeded files
// are written only into that copy, never into the checkout, and the copy is deleted afterwards.

const GUARD = "tests/config/session-zone-guard.test.ts";
const BATCH = 8;

let scratch = "";
const allowedFolder =
  readdirSync(join(ROOT, "prisma", "migrations")).find((name) => MIGRATION_FOLDER.test(name)) ?? "";

function resolveSeed(file: SeededFile): SeededFile {
  return {
    path: file.path.replace("__ALLOWED__", allowedFolder),
    text: file.text.replace("__STATEMENT__", EXPECTED_STATEMENT),
  };
}

function freshCopy(): string {
  const root = mkdtempSync(join(tmpdir(), "nutrelia-qa-guard-"));
  cpSync(join(ROOT, "src"), join(root, "src"), {
    recursive: true,
    filter: (source) => !/[\\/]src[\\/]generated(?:[\\/]|$)/u.test(source),
  });
  cpSync(join(ROOT, "prisma"), join(root, "prisma"), { recursive: true });
  cpSync(join(ROOT, "scripts"), join(root, "scripts"), { recursive: true });
  mkdirSync(join(root, "tests", "config"), { recursive: true });
  mkdirSync(join(root, "tests", "support"), { recursive: true });
  cpSync(join(ROOT, GUARD), join(root, GUARD));
  cpSync(join(ROOT, "tests", "support", "files.ts"), join(root, "tests", "support", "files.ts"));
  symlinkSync(join(ROOT, "node_modules"), join(root, "node_modules"), "junction");
  writeFileSync(
    join(root, "vitest.config.mjs"),
    'export default { test: { include: ["tests/**/*.test.ts"] } };\n',
  );
  return root;
}

function seed(root: string, files: readonly SeededFile[]): void {
  for (const file of files.map(resolveSeed)) {
    const target = join(root, file.path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, file.text);
  }
}

interface Run {
  readonly status: number | null;
  readonly output: string;
}

function runGuard(root: string): Run {
  const vitest = resolve(ROOT, "node_modules", "vitest", "vitest.mjs");
  const result = spawnSync(
    process.execPath,
    [vitest, "run", "--config", "vitest.config.mjs", "--maxWorkers=1", GUARD],
    { cwd: root, encoding: "utf8", env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" } },
  );
  return { status: result.status, output: `${result.stdout}\n${result.stderr}` };
}

const scratches: string[] = [];
function scratchCopy(): string {
  const root = freshCopy();
  scratches.push(root);
  return root;
}

beforeAll(() => {
  scratch = scratchCopy();
});
afterAll(() => {
  for (const root of scratches) rmSync(root, { recursive: true, force: true });
});

describe("AC-4 the developer's guard as a black box (scratch copy of the story head)", () => {
  it("AC4-08 / AC4-13 the untouched copy is green although the migration names SET timezone (the allow-list exists)", () => {
    const run = runGuard(scratch);
    expect(run.status, run.output).toBe(0);
    expect(run.output).toMatch(/Tests\s+\d+ passed/u);
  }, 180_000);

  const failing = MUST_FAIL.map(resolveSeed);
  const batches = Array.from({ length: Math.ceil(failing.length / BATCH) }, (_, i) =>
    failing.slice(i * BATCH, (i + 1) * BATCH),
  );
  it.each(batches.map((files, index) => [index + 1, files] as const))(
    "AC4-01..05 / AC4-09 batch %i: every seeded violating file fails the guard and is named in the failure",
    (_index, files) => {
      const root = scratchCopy();
      seed(root, files);
      const run = runGuard(root);
      expect(run.status, "the guard must fail").not.toBe(0);
      const unnamed = files.filter((file) => !run.output.includes(file.path.replaceAll("\\", "/")));
      expect(
        unnamed.map((file) => file.path),
        "files the failure message does not name",
      ).toEqual([]);
    },
    180_000,
  );

  it("AC4-09 a second file in the allowed folder fails the guard and is named", () => {
    const root = scratchCopy();
    const file = resolveSeed(SECOND_FILE_IN_ALLOWED_FOLDER);
    seed(root, [SECOND_FILE_IN_ALLOWED_FOLDER]);
    const run = runGuard(root);
    expect(run.status, run.output).not.toBe(0);
    expect(run.output).toContain(file.path);
  }, 180_000);

  it("AC4-06 / AC4-07 harmless text (identifiers, JSX options, unrelated SET) and text outside the scanned roots pass", () => {
    const root = scratchCopy();
    seed(root, MUST_PASS);
    const run = runGuard(root);
    expect(run.status, run.output).toBe(0);
  }, 180_000);

  it("AC4-10 a deleted allowed migration fails the guard; it does not widen it", () => {
    const root = scratchCopy();
    rmSync(join(root, "prisma", "migrations", allowedFolder), { recursive: true, force: true });
    expect(existsSync(join(root, "prisma", "migrations", allowedFolder))).toBe(false);
    const run = runGuard(root);
    expect(run.status, run.output).not.toBe(0);
  }, 180_000);

  it("AC4-12 known limit, recorded: text built at run time is out of reach of a text scan", () => {
    const root = scratchCopy();
    seed(root, [
      { path: "src/server/zz-limit.ts", text: 'const q = "SET TIME" + " ZONE \'UTC\'";\n' },
    ]);
    const run = runGuard(root);
    // Not a defect: the C44 raw-SQL guard is what keeps run-time SQL out of these folders.
    expect(run.status, run.output).toBe(0);
  }, 180_000);
});
