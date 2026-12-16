import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { activationReasons, sentryContractProblems } from "../../support/sentry-contract";
import { readRepository } from "../../support/sentry-snapshot";
import {
  COMPLIANT_INIT,
  INSTRUMENTATION,
  PROOF_PATH,
  PROOF_SOURCE,
  expectClean,
  expectRuleOn,
  file,
  repo,
} from "./c73-fixtures";

// QA acceptance tests for NUT-19 C73 round 2, DEF-033 (NUT-198, #111): co-located test files are
// scanned as app code, escaped Sentry specifiers are parsed, and the folder exclusions are exact
// top-level names (architecture v1.0.20 section 8, T4). Disk cases read a throw-away repository
// with the tripwire's own reader; every file is synthetic.

const roots: string[] = [];
afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

/** A contract-compliant Sentry installation on disk, plus `files`; returns what the tripwire reads. */
function disk(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), "nut19-c73r2-"));
  roots.push(root);
  const base: Record<string, string> = {
    "package.json": '{"dependencies":{"@sentry/nextjs":"11.27.0"}}',
    "package-lock.json": '{"packages":{"node_modules/@sentry/nextjs":{"version":"11.27.0"}}}',
    "src/sentry.server.config.ts": COMPLIANT_INIT.source,
    "src/instrumentation.ts": INSTRUMENTATION.source,
    [PROOF_PATH]: PROOF_SOURCE,
  };
  for (const [path, text] of Object.entries({ ...base, ...files })) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return readRepository(root);
}

const SECOND_INIT = 'import * as Sentry from "@sentry/nextjs";\nSentry.init({});\n';

describe("C73-DEF-033: co-located test files are scanned as app code", () => {
  it("the compliant installation on disk is clean (control)", () => {
    expect(sentryContractProblems(disk({}))).toEqual([]);
  });

  it.each([
    "src/lib/monitor.test.helpers.ts",
    "src/app/a.test.b/x.ts",
    "src/lib/x.test.ts",
    "src/lib/x.test.tsx",
    "src/lib/x.spec.ts",
    "src/lib/x.test.mjs",
    "src/x.test.ts",
  ])("fails a second init in %s", (path) => {
    const repository = disk({ [path]: SECOND_INIT });
    expect(repository.files.map((entry) => entry.path)).toContain(path);
    expectRuleOn(repository, "T4", path);
  });

  it.each([
    [
      "vi.mock of the package",
      'import { vi } from "vitest";\nvi.mock("@sentry/nextjs", () => ({}));\n',
    ],
    ["vi.doMock of the package", 'import { vi } from "vitest";\nvi.doMock("@sentry/nextjs");\n'],
    ["jest.mock of the package", 'jest.mock("@sentry/nextjs");\n'],
    ["a dynamic import of the package", 'export const load = () => import("@sentry/nextjs");\n'],
    ["a require of the package", 'const m = require("@sentry/nextjs");\nexport { m };\n'],
    ["calling init", 'import { init } from "@sentry/nextjs";\ninit({});\n'],
    ["holding init", 'import { init } from "@sentry/nextjs";\nexport const held = init;\n'],
    [
      "a namespace used as a value",
      'import * as S from "@sentry/nextjs";\nexport const all = S;\n',
    ],
    ["importing the init file", 'import "../sentry.server.config";\n'],
    ["importing the init file by alias", 'import "@/sentry.server.config";\n'],
    ["a forbidden option name", "export const o = { tracesSampleRate: 1 };\n"],
  ])("fails a co-located test with %s", (_title, source) => {
    expectRuleOn(disk({ "src/lib/x.test.ts": source }), "T[47]", "src/lib/x.test.ts");
  });

  it.each([
    [
      "a type import of an allowed name",
      'import type { ErrorEvent } from "@sentry/nextjs";\nexport type E = ErrorEvent;\n',
    ],
    [
      "an inline type import",
      'import { type EventHint } from "@sentry/nextjs";\nexport type H = EventHint;\n',
    ],
    [
      "test text that only mentions sentry",
      'import { it } from "vitest";\nit("sentry scrub", () => {});\n',
    ],
    ["a regular expression with a backslash", "export const r = /\\d+\\.\\d+/;\n"],
    ["a Windows-style path string", 'export const p = "C:\\\\temp\\\\x";\n'],
  ])("accepts a co-located test with %s", (_title, source) => {
    expectClean(disk({ "src/lib/x.test.ts": source }));
  });

  it("a co-located test that imports Sentry switches the tripwire on, like any other source", () => {
    const repository = readRepositoryOf({
      "src/lib/x.test.ts": 'import type { ErrorEvent } from "@sentry/nextjs";\n',
    });
    expect(activationReasons(repository).join("\n")).toContain("src/lib/x.test.ts");
  });

  it("still leaves tests/ and e2e/ unscanned", () => {
    const repository = disk({ "tests/lib/x.test.ts": SECOND_INIT, "e2e/x.spec.ts": SECOND_INIT });
    expect(sentryContractProblems(repository)).toEqual([]);
  });
});

/** A Sentry-free repository on disk (no dependency), plus `files`. */
function readRepositoryOf(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), "nut19-c73r2-"));
  roots.push(root);
  for (const [path, text] of Object.entries({ "package.json": "{}", ...files })) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return readRepository(root);
}

describe("C73-DEF-033: escaped and indirect Sentry specifiers are parsed", () => {
  const failing: Array<[string, string, string]> = [
    [
      "a unicode escape in a static import with a call",
      "src/lib/a.ts",
      'import { init } from "@\\u0073entry/nextjs";\ninit({});\n',
    ],
    [
      "a unicode escape in the init-file specifier",
      "src/lib/a.ts",
      'import "../sentry\\u002eserver.config";\n',
    ],
    [
      "a hex escape in a require",
      "src/lib/a.ts",
      'const m = require("@\\x73entry/nextjs");\nexport { m };\n',
    ],
    [
      "an escape in a template literal require",
      "src/lib/a.ts",
      "export const m = require(`@\\u0073entry/nextjs`);\n",
    ],
    [
      "a line continuation inside the name",
      "src/lib/a.ts",
      'export const m = require("@sen\\\ntry/nextjs");\n',
    ],
    [
      "createRequire",
      "src/lib/a.ts",
      'import { createRequire } from "node:module";\nexport const m = createRequire(import.meta.url)("@sentry/nextjs");\n',
    ],
    ["module.require", "src/lib/a.ts", 'export const m = module.require("@sentry/nextjs");\n'],
    ["require.call", "src/lib/a.ts", 'export const m = require.call(null, "@sentry/nextjs");\n'],
    ["a concatenated name", "src/lib/a.ts", 'export const n = "@sentry/" + "nextjs";\n'],
    [
      "a template with a substitution",
      "src/lib/a.ts",
      "const p = 'nextjs';\nexport const n = `@sentry/${p}`;\n",
    ],
    [
      "an internal package",
      "src/lib/a.ts",
      'export const m = module.require("@sentry-internal/tracing");\n',
    ],
  ];

  it.each(failing)("fails %s", (_title, path, source) => {
    expectRuleOn(repo([file(path, source)]), "T[247]", path);
  });

  it.each(failing)("fails %s when the file is a co-located test", (_title, _path, source) => {
    const repository = disk({ "src/lib/a.test.ts": source });
    expect(sentryContractProblems(repository).join("\n")).toContain("src/lib/a.test.ts");
  });

  it("does not parse-fail or flag a repository full of backslashes and no Sentry", () => {
    const quiet = {
      manifest: {},
      lock: undefined,
      files: [
        file("src/a.ts", "export const r = /\\d+/;"),
        file("src/b.ts", 'export const s = "a\\nb\\u0041";'),
        file("src/c.ts", "export const t = `line \\` quote`;"),
      ],
      paths: [],
      runtimeProof: undefined,
    };
    expect(sentryContractProblems(quiet)).toEqual([]);
  });

  it("does not flag backslashes in a Sentry-bearing repository that follow the contract", () => {
    expectClean(
      repo([file("src/lib/re.ts", "export const r = /\\d+\\.\\d+/;\nexport const s = 'a\\tb';")]),
    );
  });
});

describe("C73-PRF-01: folder exclusions are exact names at the repository root", () => {
  const excluded = [
    "out",
    "playwright-report",
    "test-results",
    ".lighthouseci",
    "lhci-reports",
    ".vercel",
    ".git",
    ".next",
    "coverage",
    ".claude",
    "claude-agent-team-kit",
    "node_modules",
  ];

  it.each(excluded)("never enters %s at the root", (folder) => {
    const paths = disk({
      [`${folder}/a.ts`]: SECOND_INIT,
      [`${folder}/deep/b.ts`]: SECOND_INIT,
    }).files.map((entry) => entry.path);
    expect(paths).not.toContain(`${folder}/a.ts`);
    expect(paths).not.toContain(`${folder}/deep/b.ts`);
  });

  it.each(excluded.filter((folder) => folder !== "node_modules"))(
    "reads a nested folder called %s",
    (folder) => {
      const nested = [`src/${folder}/a.ts`, `packages/app/${folder}/b.ts`];
      const repository = disk(Object.fromEntries(nested.map((path) => [path, SECOND_INIT])));
      for (const path of nested) {
        expect(repository.files.map((entry) => entry.path)).toContain(path);
        expectRuleOn(repository, "T4", path);
      }
    },
  );

  it.each([
    "out2",
    "outs",
    "playwright-reports",
    "test-result",
    ".vercel-x",
    "lhci-reports2",
    ".lighthouserc",
    "coverage-old",
  ])("reads the look-alike root folder %s", (folder) => {
    const repository = disk({ [`${folder}/a.ts`]: SECOND_INIT });
    expect(repository.files.map((entry) => entry.path)).toContain(`${folder}/a.ts`);
    expectRuleOn(repository, "T4", `${folder}/a.ts`);
  });

  it("keeps the exact paths src/generated, tests and e2e out of the scan, and nothing else", () => {
    const repository = disk({
      "src/generated/a.ts": SECOND_INIT,
      "tests/a.ts": SECOND_INIT,
      "e2e/a.ts": SECOND_INIT,
      "src/generated2/a.ts": SECOND_INIT,
      "src/lib/generated/a.ts": SECOND_INIT,
    });
    const paths = repository.files.map((entry) => entry.path);
    expect(paths).not.toContain("src/generated/a.ts");
    expect(paths).not.toContain("tests/a.ts");
    expect(paths).not.toContain("e2e/a.ts");
    expect(paths).toContain("src/generated2/a.ts");
    expect(paths).toContain("src/lib/generated/a.ts");
  });
});
