import { describe, expect, it } from "vitest";
import {
  RUNTIME_PROOF_PATH,
  activationReasons,
  sentryContractProblems,
} from "../support/sentry-contract";
import { expectEveryCaseToFail, expectProblem, type Case } from "../support/sentry-assertions";
import {
  PROOF,
  SERVER_CONFIG,
  addFiles,
  makeFile,
  makeInitFile,
  makeRepository,
  repositoryWith,
} from "../support/sentry-fixtures";

// The detector behind the C54 (a) tripwire (architecture section 8 "Sentry contract"), rules T1 to
// T3, T8 and the failure messages, shown on fixtures: one compliant repository that stays green
// (QA probe P3) and, for every rule, repositories that must fail. T4 to T6 are in
// sentry-contract-init.test.ts and sentry-contract-options.test.ts, T7 in sentry-contract-names.test.ts,
// the walk of the real repository in sentry-snapshot.test.ts. The repository itself is checked in
// tests/config/age-gate-redaction.test.ts.

describe("T1 activation: dormant without Sentry, active with any trace of it", () => {
  const nothing = makeRepository({
    manifest: {},
    lock: undefined,
    files: [],
    runtimeProof: undefined,
  });

  it("is dormant on a repository with no Sentry", () => {
    expect(sentryContractProblems(nothing)).toEqual([]);
  });

  it("is dormant on look-alikes, comments and strings that only mention Sentry", () => {
    const quiet = makeRepository({
      manifest: { dependencies: { "@sentryfoo/x": "1", sentry: "1" } },
      lock: { packages: { "node_modules/@sentryfoo/x": { version: "1.0.0" } } },
      files: [
        makeFile("src/a.ts", "// Sentry (@sentry/nextjs) arrives in STORY-01.08\nexport {};"),
        makeFile("next.config.ts", 'export const glob = "@sentry/*";'),
      ],
      runtimeProof: undefined,
    });
    expect(sentryContractProblems(quiet)).toEqual([]);
  });

  it("is dormant on forbidden names and a client file name while nothing else shows Sentry", () => {
    const quiet = makeRepository({
      manifest: {},
      lock: undefined,
      files: [makeFile("src/lib/x.ts", "export const o = { tracesSampleRate: 1 };")],
      paths: ["sentry.client.config.ts"],
      runtimeProof: undefined,
    });
    expect(sentryContractProblems(quiet)).toEqual([]);
  });

  it("stays green on the compliant repository (probe P3)", () => {
    expect(sentryContractProblems(makeRepository())).toEqual([]);
  });

  it.each(["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"])(
    "activates on a Sentry key in %s",
    (section) => {
      const fixture = { ...nothing, manifest: { [section]: { "@sentry/cli": "2.0.0" } } };
      expect(activationReasons(fixture)).toHaveLength(1);
    },
  );

  it.each([
    ["overrides", { overrides: { "@sentry/core": "11.27.0" } }],
    ["nested overrides", { overrides: { next: { "@sentry-internal/x": "1.0.0" } } }],
    ["an npm: alias value (probe P5)", { dependencies: { errs: "npm:@sentry/nextjs@^11.0.0" } }],
    ["an npm: alias in overrides", { overrides: { y: "npm:@sentry-internal/x@1" } }],
  ])("activates on %s", (_title, manifest) => {
    expect(activationReasons({ ...nothing, manifest })).toHaveLength(1);
  });

  it.each(["node_modules/@sentry/core", "node_modules/foo/node_modules/@sentry-internal/x"])(
    "activates on the lock file key %s",
    (key) => {
      expect(activationReasons({ ...nothing, lock: { packages: { [key]: {} } } })).toHaveLength(1);
    },
  );

  it.each([
    'import { init } from "@sentry/nextjs";',
    'import "@sentry-internal/tracing";',
    'import type { Event } from "@sentry/core";',
    'const sentry = require("@sentry/node");',
    'const sentry = await import("@sentry/nextjs");',
    'export * from "@sentry/nextjs";',
  ])("activates on the import %s", (line) => {
    const fixture = { ...nothing, files: [makeFile("src/a.ts", line)] };
    expect(activationReasons(fixture)).toHaveLength(1);
  });
});

describe("T2 version (S1): major 11, exact pin, only @sentry/nextjs", () => {
  const dependency = (spec: string) =>
    makeRepository({ manifest: { dependencies: { "@sentry/nextjs": spec } } });

  it.each(["^11.27.0", "~11.27.0", "*", "11.x", ">=11", "npm:@sentry/nextjs@11.27.0"])(
    "fails the spec %s",
    (spec) => {
      expectProblem(dependency(spec), "T2", "package.json");
    },
  );

  const lockVersion = (version: string) =>
    makeRepository({ lock: { packages: { "node_modules/@sentry/nextjs": { version } } } });

  expectEveryCaseToFail([
    [
      "another direct @sentry package",
      () =>
        makeRepository({
          manifest: {
            dependencies: { "@sentry/nextjs": "11.27.0" },
            devDependencies: { "@sentry/cli": "2.0.0" },
          },
        }),
      "T2",
      "package.json",
    ],
    [
      "an alias of @sentry/nextjs under another name (probe P5)",
      () => makeRepository({ manifest: { dependencies: { errs: "npm:@sentry/nextjs@11.27.0" } } }),
      "T2",
      "package.json",
    ],
    [
      "no @sentry/nextjs dependency at all",
      () => makeRepository({ manifest: {}, lock: undefined }),
      "T2",
      "package.json",
    ],
    ["a v10 lock entry", () => lockVersion("10.78.1"), "T2", "package-lock.json"],
    ["a v12 lock entry", () => lockVersion("12.0.0"), "T2", "package-lock.json"],
    [
      "v10 in package.json when there is no lock entry",
      () => ({ ...dependency("10.78.1"), lock: undefined }),
      "T2",
      "package.json",
    ],
    [
      "an import of a Sentry package other than @sentry/nextjs",
      () => addFiles(makeFile("src/a.ts", 'import { init } from "@sentry/core";')),
      "T2",
      "src/a.ts",
    ],
  ]);

  it("passes an exact v11 spec when there is no lock entry", () => {
    expect(sentryContractProblems({ ...dependency("11.27.0"), lock: undefined })).toEqual([]);
  });
});

describe("T3 client ban (S2): no client or Edge init, no Sentry in browser code", () => {
  const browser = (path: string, text: string) => () => addFiles(makeFile(path, text));
  const named =
    (...paths: string[]) =>
    () =>
      makeRepository({ paths });
  const IMPORT_SENTRY =
    'import { captureException } from "@sentry/nextjs";\nexport const f = captureException;';

  const everywhere: Case[] = [
    [
      "instrumentation-client.ts in the root",
      named("instrumentation-client.ts"),
      "T3",
      "instrumentation-client.ts",
    ],
    [
      "instrumentation-client.ts in src",
      named("src/instrumentation-client.ts"),
      "T3",
      "src/instrumentation-client.ts",
    ],
    ["sentry.client.config.js", named("sentry.client.config.js"), "T3", "sentry.client.config.js"],
    ["sentry.edge.config.ts", named("sentry.edge.config.ts"), "T3", "sentry.edge.config.ts"],
    // #101 F2 (SEC-R2-02): the check is repository-wide, not limited to src/ and the root.
    [
      "a client file in tests/ (never scanned for T4)",
      named("tests/fixtures/sentry.client.config.ts"),
      "T3",
      "tests/fixtures/sentry.client.config.ts",
    ],
    [
      "an Edge file in e2e/",
      named("e2e/support/sentry.edge.config.mjs"),
      "T3",
      "e2e/support/sentry.edge.config.mjs",
    ],
    [
      "a client file in scripts/",
      named("scripts/instrumentation-client.js"),
      "T3",
      "scripts/instrumentation-client.js",
    ],
    [
      "a client file in src/generated",
      named("src/generated/sentry.client.config.ts"),
      "T3",
      "src/generated/sentry.client.config.ts",
    ],
    [
      "a client file in a directory called generated",
      named("src/lib/generated/instrumentation-client.ts"),
      "T3",
      "src/lib/generated/instrumentation-client.ts",
    ],
    [
      "a client file in a source file list",
      browser("config/sentry.client.config.ts", "export {};"),
      "T3",
    ],
  ];

  expectEveryCaseToFail([
    ...everywhere,
    [
      "a use client file that imports Sentry",
      browser("src/app/x.tsx", `"use client";\n${IMPORT_SENTRY}`),
      "T3",
    ],
    [
      "global-error.tsx that imports Sentry",
      browser("src/app/global-error.tsx", IMPORT_SENTRY),
      "T3",
    ],
    ["a component that imports Sentry", browser("src/components/a.tsx", IMPORT_SENTRY), "T3"],
  ]);

  it("allows a server file to import captureException and flush", () => {
    expect(sentryContractProblems(browser("src/server/x.ts", IMPORT_SENTRY)())).toEqual([]);
  });

  it("does not mistake a similar file name for a client file", () => {
    const similar = named("src/sentry.clients.config.ts", "src/my-instrumentation-client.ts");
    expect(sentryContractProblems(similar())).toEqual([]);
  });
});

describe("T8 runtime proof present (C54 (c), SEC-04; S6 case from v1.0.17)", () => {
  const proof = (runtimeProof: string | undefined) => () => makeRepository({ runtimeProof });
  const BASE =
    'import { registerAction } from "@/actions/auth";\nconst transport = stubTransport();';
  const both = 'const env = { SENTRY_TRACES_SAMPLE_RATE: "1", SENTRY_SPOTLIGHT: "u" };';

  expectEveryCaseToFail([
    ["no tests/integration/sentry-envelope.test.ts", proof(undefined), "T8", RUNTIME_PROOF_PATH],
    [
      "a proof that never mentions registerAction",
      proof(`const transport = stubTransport();\n${both}`),
      "T8",
      RUNTIME_PROOF_PATH,
    ],
    [
      "a proof with no transport",
      proof(`import { registerAction } from "@/actions/auth";\n${both}`),
      "T8",
      RUNTIME_PROOF_PATH,
    ],
    [
      "a proof that only talks about both in a comment",
      proof(`// registerAction through a stub transport\n${both}`),
      "T8",
      RUNTIME_PROOF_PATH,
    ],
    [
      "a proof that does not set SENTRY_TRACES_SAMPLE_RATE",
      proof(`${BASE}\nconst env = { SENTRY_SPOTLIGHT: "u" };`),
      "T8",
      RUNTIME_PROOF_PATH,
    ],
    [
      "a proof that does not set SENTRY_SPOTLIGHT",
      proof(`${BASE}\nconst env = { SENTRY_TRACES_SAMPLE_RATE: "1" };`),
      "T8",
      RUNTIME_PROOF_PATH,
    ],
    [
      "a proof that names both variables only in comments",
      proof(`${BASE}\n// SENTRY_TRACES_SAMPLE_RATE and SENTRY_SPOTLIGHT`),
      "T8",
      RUNTIME_PROOF_PATH,
    ],
    [
      "a proof whose only transport is a word in a string",
      proof(`import { registerAction } from "@/actions/auth";\nconst t = "transport";\n${both}`),
      "T8",
      RUNTIME_PROOF_PATH,
    ],
  ]);

  it("names the variable that the proof leaves out", () => {
    const problems = sentryContractProblems(
      makeRepository({ runtimeProof: `${BASE}\nconst e = { SENTRY_SPOTLIGHT: "u" };` }),
    );
    expect(problems.join("\n")).toContain("SENTRY_TRACES_SAMPLE_RATE");
  });

  it.each([
    ["the variables as object keys", PROOF],
    [
      "the variables as quoted keys",
      `${BASE}\nconst env = { "SENTRY_TRACES_SAMPLE_RATE": "1", "SENTRY_SPOTLIGHT": "u" };`,
    ],
    [
      "the variables as strings and process.env members",
      `${BASE}\nvi.stubEnv("SENTRY_TRACES_SAMPLE_RATE", "1");\nprocess.env.SENTRY_SPOTLIGHT = "u";`,
    ],
  ])("accepts a proof with registerAction, a stub transport and %s", (_title, runtimeProof) => {
    expect(sentryContractProblems(makeRepository({ runtimeProof }))).toEqual([]);
  });
});

describe("failure messages", () => {
  const brokenInit = () =>
    sentryContractProblems(
      repositoryWith(
        makeInitFile(
          "...({ sendDefaultPii: false } as object),\n  beforeSend(event) { delete event.request; return event; },",
        ),
      ),
    );

  it("start with the rule, name the file and point to architecture section 8", () => {
    const problems = brokenInit();
    expect(problems.length).toBeGreaterThan(0);
    for (const message of problems) {
      expect(message).toMatch(/^T[1-8] \(/);
      expect(message).toContain(SERVER_CONFIG);
      expect(message).toContain('architecture section 8 "Sentry contract"');
    }
  });

  it("never tell the developer to set sendDefaultPii", () => {
    for (const message of brokenInit()) {
      expect(message).not.toMatch(/(set|use|add)\s+sendDefaultPii|sendDefaultPii\s*:\s*false/i);
    }
  });
});
