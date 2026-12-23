import { describe, expect, it } from "vitest";
import { ROOT } from "../../support/files";
import { activationReasons, sentryContractProblems } from "../../support/sentry-contract";
import { readRepository } from "../../support/sentry-snapshot";
import {
  COMPLIANT_INIT,
  INSTRUMENTATION,
  expectClean,
  expectRuleOn,
  file,
  problemsOf,
  repo,
} from "./c73-fixtures";

// QA acceptance tests for NUT-19 C73, architecture v1.0.17 section 8 rules T1, T2 and T3 (F2: client
// and Edge file names anywhere in the repository), and the dormant check on today's repository.

describe("C73: the tripwire on the real repository", () => {
  // NUT-116 T6 added `@sentry/nextjs`, so the tripwire is no longer dormant here (it was before):
  // it is active, and it must report no problem.
  it("is active (Sentry is installed) and reports no problem for the real repository", () => {
    const snapshot = readRepository(ROOT);
    expect(activationReasons(snapshot).length).toBeGreaterThan(0);
    expect(sentryContractProblems(snapshot)).toEqual([]);
  });

  it("stays silent on a Sentry-free repository full of look-alike text", () => {
    const quiet = {
      manifest: { dependencies: { next: "16.0.0", sentry: "1.0.0", "@sentryx/foo": "1.0.0" } },
      lock: { packages: { "node_modules/sentry-like": { version: "1.0.0" } } },
      files: [
        file(
          "src/a.ts",
          '// import * as S from "@sentry/nextjs"; S.init({})\nexport const a = "@sentry/nextjs";',
        ),
        file("src/b.ts", "export const o = { tracesSampleRate: 1, sendDefaultPii: true };"),
        file("src/c.ts", "/* init( */ export const init = () => 1;\ninit();"),
      ],
      paths: ["instrumentation-client.ts", "sentry.client.config.ts", "sentry.edge.config.js"],
      runtimeProof: undefined,
    };
    expect(activationReasons(quiet)).toEqual([]);
    expect(sentryContractProblems(quiet)).toEqual([]);
  });
});

describe("C73-T1: every trace of Sentry switches the tripwire on", () => {
  const dormant = { manifest: {}, lock: undefined, files: [], paths: [], runtimeProof: undefined };

  it.each([
    ["dependencies", { dependencies: { "@sentry/nextjs": "11.27.0" } }],
    ["devDependencies", { devDependencies: { "@sentry/node": "11.27.0" } }],
    ["optionalDependencies", { optionalDependencies: { "@sentry-internal/x": "1.0.0" } }],
    ["peerDependencies", { peerDependencies: { "@sentry/core": "11.0.0" } }],
    ["overrides", { overrides: { "@sentry/core": "11.27.0" } }],
    ["a nested override", { overrides: { foo: { "@sentry/core": "11.27.0" } } }],
    ["an npm alias value", { dependencies: { errs: "npm:@sentry/nextjs@11.27.0" } }],
    ["an internal alias value", { devDependencies: { errs: "npm:@sentry-internal/x@1.0.0" } }],
  ])("activates for %s in package.json", (_title, manifest) => {
    expect(activationReasons({ ...dormant, manifest }).length).toBeGreaterThan(0);
    expect(sentryContractProblems({ ...dormant, manifest }).length).toBeGreaterThan(0);
  });

  it.each(["node_modules/@sentry/core", "node_modules/a/node_modules/@sentry-internal/x"])(
    "activates for the lock key %s",
    (key) => {
      const lock = { packages: { [key]: { version: "11.27.0" } } };
      expect(activationReasons({ ...dormant, lock }).length).toBeGreaterThan(0);
    },
  );

  it.each([
    'import { init } from "@sentry/nextjs";',
    'import * as S from "@sentry/node";',
    'export * from "@sentry-internal/x";',
    'const m = require("@sentry/nextjs");',
    'void import("@sentry/nextjs");',
  ])("activates for the source text %s in src/", (source) => {
    const fixture = { ...dormant, files: [file("src/a.ts", source)] };
    expect(activationReasons(fixture).length).toBeGreaterThan(0);
    expect(sentryContractProblems(fixture).length).toBeGreaterThan(0);
  });
});

describe("C73-T2: one pinned major, @sentry/nextjs only", () => {
  const withSpec = (spec: string) =>
    repo([], { manifest: { dependencies: { "@sentry/nextjs": spec } }, lock: undefined });

  it.each([
    "^11.27.0",
    "~11.27.0",
    "*",
    "11.x",
    ">=11",
    "latest",
    "npm:@sentry/nextjs@11.27.0",
    "11",
  ])("fails the spec %s in package.json", (spec) => {
    expectRuleOn(withSpec(spec), "T2", "package.json");
  });

  it.each(["11.27.0", "11.0.0", "11.27.0-beta.1"])("accepts the exact spec %s", (spec) => {
    expectClean(withSpec(spec));
  });

  it.each(["10.78.1", "12.0.0", "9.0.0"])(
    "fails an installed major that is not 11 (%s)",
    (version) => {
      const fixture = repo([], {
        lock: { packages: { "node_modules/@sentry/nextjs": { version } } },
      });
      expectRuleOn(fixture, "T2", "package-lock.json");
    },
  );

  it("fails a second direct Sentry package and an internal one", () => {
    for (const extra of ["@sentry/node", "@sentry/core", "@sentry-internal/tracing"]) {
      const fixture = repo([], {
        manifest: {
          dependencies: { "@sentry/nextjs": "11.27.0" },
          devDependencies: { [extra]: "11.27.0" },
        },
      });
      expectRuleOn(fixture, "T2", "package.json");
    }
  });

  it("fails when only the lock mentions Sentry and no direct dependency exists", () => {
    expectRuleOn(repo([], { manifest: {} }), "T2", "package.json");
  });

  it("fails an import of a Sentry package other than @sentry/nextjs", () => {
    const fixture = repo([
      file(
        "src/lib/a.ts",
        'import { captureException } from "@sentry/node";\ncaptureException(1);',
      ),
    ]);
    expectRuleOn(fixture, "T2", "src/lib/a.ts");
  });
});

describe("C73-F2 / T3: client and Edge file names are refused anywhere in the repository", () => {
  const forbiddenNames = [
    "instrumentation-client.ts",
    "instrumentation-client.js",
    "instrumentation-client.mjs",
    "instrumentation-client.d.ts",
    "sentry.client.config.ts",
    "sentry.client.config.js",
    "sentry.edge.config.ts",
    "sentry.edge.config.mjs",
  ];
  const places = [
    "",
    "src/",
    "src/lib/",
    "tests/",
    "tests/fixtures/",
    "e2e/",
    "scripts/",
    "src/generated/",
    "src/generated/deep/",
    "packages/app/generated/",
    "docs/",
    "prisma/",
  ];

  it.each(places.flatMap((place) => forbiddenNames.map((name) => `${place}${name}`)))(
    "fails %s",
    (path) => {
      expectRuleOn(repo([], { paths: [path] }), "T3", path);
    },
  );

  it.each([
    "instrumentation.ts",
    "src/instrumentation.ts",
    "sentry.server.config.ts",
    "src/sentry.server.config.ts",
    "my-instrumentation-client.ts",
    "sentry.client.config",
    "src/instrumentation-clients.ts",
    "src/sentry.client.configs.ts",
    "docs/sentry.client.config.md.txt.bak/readme",
  ])("does not refuse the look-alike %s", (path) => {
    expect(problemsOf(repo([], { paths: [path] })).filter((line) => line.startsWith("T3"))).toEqual(
      [],
    );
  });

  it("sees the name even when the file is not a scanned source file", () => {
    expectRuleOn(
      repo([], {
        paths: ["tests/sentry.client.config.ts"],
        files: [COMPLIANT_INIT, INSTRUMENTATION],
      }),
      "T3",
      "tests/sentry.client.config.ts",
    );
  });

  it.each([
    [
      "a use-client file",
      "src/lib/a.ts",
      '"use client";\nimport { captureException } from "@sentry/nextjs";\nexport const a = captureException;',
    ],
    [
      "single-quoted directive",
      "src/lib/a.ts",
      "'use client'\nimport { flush } from \"@sentry/nextjs\";\nexport const a = flush;",
    ],
    [
      "directive after a comment",
      "src/lib/a.tsx",
      '// note\n"use client";\nimport { flush } from "@sentry/nextjs";\nexport const a = flush;',
    ],
    [
      "global-error",
      "src/app/global-error.tsx",
      'import { captureException } from "@sentry/nextjs";\nexport default captureException;',
    ],
    [
      "a component",
      "src/components/x.tsx",
      'import { flush } from "@sentry/nextjs";\nexport const a = flush;',
    ],
    [
      "a nested component",
      "src/components/deep/y.ts",
      'import type { ErrorEvent } from "@sentry/nextjs";\nexport type A = ErrorEvent;',
    ],
  ])("refuses a Sentry import in %s", (_title, path, source) => {
    expectRuleOn(repo([file(path, source)]), "T3", path);
  });

  it("allows a server file to import captureException and flush", () => {
    expectClean(
      repo([
        file(
          "src/server/log/report.ts",
          'import { captureException, flush } from "@sentry/nextjs";\nexport const r = [captureException, flush];',
        ),
      ]),
    );
  });
});
