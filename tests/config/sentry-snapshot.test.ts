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
    "out",
    "playwright-report",
    "test-results",
    ".lighthouseci",
    "lhci-reports",
    ".vercel",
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
    "src/out",
    "docs/test-results",
    "lib/playwright-report",
    "src/.lighthouseci",
    "a/b/lhci-reports",
    "lib/.vercel",
    "outputs",
    "out2",
    ".vercel-cache",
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
    "src/a.test.ts",
    "src/a.test.tsx",
    "src/lib/x.test.ts",
    "src/lib/monitor.test.helpers.ts",
    "src/app/a.test.b/page.ts",
  ])("reads %s", (path) => {
    expect(isScannedSource(path)).toBe(true);
  });

  it.each([
    "src/generated/prisma/client.ts",
    "src/generated/x.ts",
    "tests/config/a.ts",
    "e2e/support/a.ts",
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
  const BARE_INIT = 'import { init } from "@sentry/nextjs";\ninit({});';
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
    "out/a.ts": "export {};",
    "playwright-report/a.js": "export {};",
    "test-results/a.ts": "export {};",
    ".lighthouseci/a.js": "export {};",
    "lhci-reports/a.js": "export {};",
    ".vercel/output/a.js": "export {};",
    "src/out/a.ts": "export {};",
    "docs/test-results/a.ts": "export {};",
    "src/lib/monitor.test.helpers.ts": BARE_INIT,
    "src/app/a.test.b/page.ts": BARE_INIT,
    "src/lib/x.test.ts": BARE_INIT,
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

  it("scans source below nested folders named like an exclusion, test-named files, and outside src/", () => {
    const scanned = readRepository(root)
      .files.map((file) => file.path)
      .sort();
    expect(scanned).toEqual([
      "config/sentry.ts",
      "docs/test-results/a.ts",
      "scripts/instrumentation-client.js",
      "src/app/a.test.b/page.ts",
      "src/app/page.ts",
      "src/lib/generated/sentry.ts",
      "src/lib/monitor.test.helpers.ts",
      "src/lib/x.test.ts",
      "src/out/a.ts",
    ]);
  });

  it.each([
    "src/generated/prisma/client.ts",
    "tests/support/a.ts",
    "e2e/b.spec.ts",
    "README.md",
    "src/out/a.ts",
    "docs/test-results/a.ts",
  ])("lists %s for the T3 name check", (path) => {
    expect(readRepository(root).paths).toContain(path);
  });

  it.each([
    "node_modules",
    ".next",
    ".claude",
    ".git",
    "coverage",
    "claude-agent-team-kit",
    "out",
    "playwright-report",
    "test-results",
    ".lighthouseci",
    "lhci-reports",
    ".vercel",
  ])("never lists a file below the root folder %s", (folder) => {
    const below = readRepository(root).paths.filter((path) => path.startsWith(`${folder}/`));
    expect(below).toEqual([]);
  });

  it("never lists a file below a nested node_modules", () => {
    const below = readRepository(root).paths.filter((path) => path.includes("node_modules/"));
    expect(below).toEqual([]);
  });

  it.each([
    "src/lib/generated/sentry.ts",
    "config/sentry.ts",
    "src/lib/monitor.test.helpers.ts",
    "src/app/a.test.b/page.ts",
    "src/lib/x.test.ts",
  ])("makes the tripwire fail (T4) on a bare init in %s", (path) => {
    const problems = sentryContractProblems(readRepository(root));
    const escaped = path.replaceAll(".", String.raw`\.`);
    expect(problems).toContainEqual(expect.stringMatching(new RegExp(`^T4 .*${escaped}`)));
  });

  it("makes the tripwire fail (T3) on a client file name outside src/", () => {
    const problems = sentryContractProblems(readRepository(root));
    expect(problems).toContainEqual(
      expect.stringMatching(/^T3 .*scripts\/instrumentation-client\.js/),
    );
  });
});
