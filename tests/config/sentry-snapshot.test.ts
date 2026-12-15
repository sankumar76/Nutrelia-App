import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sentryContractProblems } from "../support/sentry-contract";
import { isEntered, isScannedSource, readRepository } from "../support/sentry-snapshot";

// How the tripwire reads the repository (architecture section 8 "Sentry contract", T3 and T4;
// #101 F2, SEC-R2-02): the scan covers the whole repository except the listed exclusions, so a
// directory that merely looks like one of them (a nested `generated`, `coverage` or `tests`) is
// still read. The pure predicates are tested directly, the walk on a throw-away directory.

describe("isEntered: the directories the walk never goes into", () => {
  it.each([
    "node_modules",
    "src/node_modules",
    "docs/a/node_modules",
    ".git",
    ".next",
    "coverage",
    ".claude",
    "claude-agent-team-kit",
  ])("skips %s", (path) => {
    expect(isEntered(path)).toBe(false);
  });

  it.each([
    "src",
    "src/generated",
    "src/lib/generated",
    "generated",
    "scripts",
    "src/coverage",
    "lib/.next",
    "lib/.claude",
    "docs/claude-agent-team-kit",
    "tests",
    "e2e",
    "config",
  ])("enters %s", (path) => {
    expect(isEntered(path)).toBe(true);
  });
});

describe("isScannedSource: the files the T4 scan reads", () => {
  it.each([
    "src/a.ts",
    "src/lib/generated/s.ts",
    "src/lib/tests/s.ts",
    "next.config.ts",
    "scripts/boot.mjs",
    "prisma/seed/x.ts",
    "config/sentry.ts",
    "vitest.config.ts",
    "src/a.tsx",
    "src/a.cjs",
  ])("reads %s", (path) => {
    expect(isScannedSource(path)).toBe(true);
  });

  it.each([
    "src/generated/prisma/client.ts",
    "src/generated/x.ts",
    "tests/config/a.ts",
    "e2e/support/a.ts",
    "src/a.test.ts",
    "src/a.test.tsx",
    "README.md",
    "package.json",
    "public/logo.svg",
    "src/a.d.json",
  ])("skips %s", (path) => {
    expect(isScannedSource(path)).toBe(false);
  });

  it("does not skip a directory that only starts like an excluded one", () => {
    expect(isScannedSource("src/generated-clients/a.ts")).toBe(true);
    expect(isScannedSource("tests-helpers/a.ts")).toBe(true);
    expect(isScannedSource("e2e2/a.ts")).toBe(true);
  });
});

describe("readRepository on a throw-away directory", () => {
  let root = "";
  const LAYOUT: Record<string, string> = {
    "package.json": JSON.stringify({ dependencies: {} }),
    "src/app/page.ts": "export {};",
    "src/generated/prisma/client.ts": "export {};",
    "src/lib/generated/sentry.ts": 'import { init } from "@sentry/nextjs";\ninit({});',
    "config/sentry.ts": 'import { init } from "@sentry/nextjs";\ninit({});',
    "tests/support/a.ts": "export {};",
    "e2e/b.spec.ts": "export {};",
    "node_modules/pkg/index.ts": "export {};",
    "src/node_modules/pkg/index.ts": "export {};",
    ".next/server/a.js": "export {};",
    ".claude/tmp/x.ts": "export {};",
    ".git/hooks/pre-commit.js": "export {};",
    "coverage/lcov.js": "export {};",
    "claude-agent-team-kit/a.ts": "export {};",
    "scripts/instrumentation-client.js": "export {};",
    "README.md": "# readme",
  };

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "sentry-snapshot-"));
    for (const [path, text] of Object.entries(LAYOUT)) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text);
    }
  });

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("scans source below a nested directory called generated, and outside src/", () => {
    const scanned = readRepository(root)
      .files.map((file) => file.path)
      .sort();
    expect(scanned).toEqual([
      "config/sentry.ts",
      "scripts/instrumentation-client.js",
      "src/app/page.ts",
      "src/lib/generated/sentry.ts",
    ]);
  });

  it("lists every file outside the never-entered directories for the T3 name check", () => {
    const { paths } = readRepository(root);
    expect(paths).toContain("src/generated/prisma/client.ts");
    expect(paths).toContain("tests/support/a.ts");
    expect(paths).toContain("e2e/b.spec.ts");
    expect(paths).toContain("README.md");
    for (const hidden of [
      "node_modules",
      ".next",
      ".claude",
      ".git",
      "coverage",
      "claude-agent-team-kit",
    ]) {
      expect(paths.filter((path) => path.includes(hidden))).toEqual([]);
    }
  });

  it("makes the tripwire fail on Sentry that hides in a nested generated directory", () => {
    const problems = sentryContractProblems(readRepository(root));
    expect(problems).toContainEqual(expect.stringMatching(/^T4 .*src\/lib\/generated\/sentry\.ts/));
    expect(problems).toContainEqual(expect.stringMatching(/^T4 .*config\/sentry\.ts/));
    expect(problems).toContainEqual(
      expect.stringMatching(/^T3 .*scripts\/instrumentation-client\.js/),
    );
  });
});
