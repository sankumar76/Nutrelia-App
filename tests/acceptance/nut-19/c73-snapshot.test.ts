import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { activationReasons, sentryContractProblems } from "../../support/sentry-contract";
import { readRepository } from "../../support/sentry-snapshot";
import {
  COMPLIANT_INIT,
  INIT_PATH,
  INSTRUMENTATION,
  PROOF_PATH,
  PROOF_SOURCE,
} from "./c73-fixtures";

// QA acceptance tests for NUT-19 C73, GitHub #101 F2: the scan scope, read from a real directory.

describe("C73-F2: scan scope, read from a real directory", () => {
  const roots: string[] = [];
  afterAll(() => {
    for (const root of roots) rmSync(root, { recursive: true, force: true });
  });

  /** A throw-away repository on disk (synthetic files only), read by the tripwire's own reader. */
  function disk(files: Record<string, string>) {
    const root = mkdtempSync(join(tmpdir(), "nut19-c73-"));
    roots.push(root);
    for (const [path, text] of Object.entries({ "package.json": "{}", ...files })) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), text);
    }
    return readRepository(root);
  }

  const stray = 'import * as Sentry from "@sentry/nextjs";\nSentry.init({});\n';

  it.each([
    "src/app/page.ts",
    "scripts/seed.ts",
    "prisma/seed.mts",
    "next.config.ts",
    "middleware.cts",
    "src/lib/a.jsx",
    "src/lib/a.tsx",
    "src/lib/a.mjs",
    "src/lib/a.cjs",
    "docs/example.ts",
    "src/generated-x/a.ts",
    "src/generatedfoo.ts",
    "src/lib/generated/a.ts",
    "packages/app/generated/a.ts",
    "src/coverage/a.ts",
    "src/.claude/a.ts",
    "packages/app/.next/a.ts",
    "packages/app/.git-x/a.ts",
    "tests-extra/a.ts",
    "e2ee/a.ts",
    "src/tests/a.ts",
    "src/e2e/a.ts",
    "tools/tests/a.ts",
    "app.spec.ts",
    "src/lib/a.spec.ts",
  ])("scans %s", (path) => {
    expect(disk({ [path]: stray }).files.map((entry) => entry.path)).toContain(path);
  });

  it.each([
    "node_modules/pkg/index.ts",
    "node_modules/@scope/pkg/dist/a.js",
    "packages/app/node_modules/pkg/a.ts",
    ".next/server/a.js",
    "coverage/a.ts",
    ".claude/hooks/a.ts",
    "claude-agent-team-kit/a.ts",
    "src/generated/a.ts",
    "src/generated/deep/er/a.ts",
    "tests/a.ts",
    "tests/fixtures/b.ts",
    "e2e/a.ts",
    "e2e/pages/b.ts",
    ".git/hooks/a.ts",
  ])("does not scan %s (listed exclusion)", (path) => {
    expect(disk({ [path]: stray }).files.map((entry) => entry.path)).not.toContain(path);
  });

  it("does not scan file types that are not scripts", () => {
    const paths = disk({
      "src/a.json": stray,
      "src/a.md": stray,
      "src/a.css": stray,
      "src/a.d.ts.map": stray,
    }).files;
    expect(paths).toEqual([]);
  });

  it("lists every file in paths, including the ones the T4 scan leaves out", () => {
    const repository = disk({
      "tests/a.ts": "",
      "src/generated/x.txt": "",
      "e2e/p.png": "",
      "docs/readme.md": "",
    });
    for (const path of ["tests/a.ts", "src/generated/x.txt", "e2e/p.png", "docs/readme.md"]) {
      expect(repository.paths).toContain(path);
    }
  });

  it("T3 sees a client file name in tests/, e2e/, scripts/ and src/generated, not in node_modules", () => {
    for (const place of [
      "tests",
      "e2e",
      "scripts",
      "src/generated",
      "src/generated/deep",
      "pkg/generated",
    ]) {
      const repository = disk({
        "package.json": '{"dependencies":{"@sentry/nextjs":"11.27.0"}}',
        [`${place}/instrumentation-client.ts`]: "export {};",
      });
      expect(sentryContractProblems(repository).join("\n")).toContain(
        `T3 (S2 client and Edge ban) ${place}/instrumentation-client.ts`,
      );
    }
    const quiet = disk({
      "package.json": '{"dependencies":{"@sentry/nextjs":"11.27.0"}}',
      "node_modules/x/instrumentation-client.js": "",
    });
    expect(sentryContractProblems(quiet).join("\n")).not.toContain("instrumentation-client");
  });

  it("an import of @sentry/ in tests/ or e2e/ is outside the contract's scan (fixtures are not app code)", () => {
    const repository = disk({ "tests/a.ts": stray, "e2e/a.ts": stray });
    expect(activationReasons(repository)).toEqual([]);
  });

  it("reads a compliant installation from disk and finds it clean", () => {
    const repository = disk({
      "package.json": '{"dependencies":{"@sentry/nextjs":"11.27.0"}}',
      "package-lock.json": '{"packages":{"node_modules/@sentry/nextjs":{"version":"11.27.0"}}}',
      [INIT_PATH]: COMPLIANT_INIT.source,
      "src/instrumentation.ts": INSTRUMENTATION.source,
      [PROOF_PATH]: PROOF_SOURCE,
    });
    expect(activationReasons(repository).length).toBeGreaterThan(0);
    expect(sentryContractProblems(repository)).toEqual([]);
  });

  it("fails the same installation once a second init sits in a scanned look-alike directory", () => {
    const repository = disk({
      "package.json": '{"dependencies":{"@sentry/nextjs":"11.27.0"}}',
      "package-lock.json": '{"packages":{"node_modules/@sentry/nextjs":{"version":"11.27.0"}}}',
      [INIT_PATH]: COMPLIANT_INIT.source,
      "src/instrumentation.ts": INSTRUMENTATION.source,
      [PROOF_PATH]: PROOF_SOURCE,
      "src/generated-extra/boot.ts": stray,
    });
    expect(sentryContractProblems(repository).join("\n")).toContain("src/generated-extra/boot.ts");
  });
});
