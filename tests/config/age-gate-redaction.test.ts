import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, filesUnder, readJson } from "../support/files";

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
});

// The Sentry half of AC-7 (NFR-04, C54, GitHub #82, NUT-19 SEC-01). No `@sentry/*` package exists
// yet, so the repository check below passes vacuously. It fails the moment one is added (or its
// import appears in source) without an explicit `sendDefaultPii: false` and a `beforeSend` that
// drops the request, so a Server Action body (date of birth, password, email) cannot reach a
// third-party processor. STORY-01.08 owns the runtime proof: an event built from a failing
// `registerAction` carries no `dateOfBirth`, `password` or `email`, no cookies and no headers.
// This check is a source-level tripwire only; it does not replace that test.

interface SentryFile {
  readonly path: string;
  readonly source: string;
}

const SENTRY_PACKAGE = /^@sentry(-internal)?\//;
const DEPENDENCY_SECTIONS = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
] as const;
/** Where a Sentry init lives even when the file does not import `@sentry/*` itself. */
const SENTRY_CONFIG_FILE = /(^|\/)(sentry\.[\w.-]*config\.\w+|instrumentation(-client)?\.\w+)$/;
const SOURCE_FILE = /\.(c|m)?(t|j)sx?$/;

function sentryDependencyNames(manifest: Record<string, unknown>): string[] {
  return DEPENDENCY_SECTIONS.flatMap((section) => {
    const entries = manifest[section];
    if (typeof entries !== "object" || entries === null) return [];
    return Object.keys(entries).filter((name) => SENTRY_PACKAGE.test(name));
  });
}

/** Removes comments, so a `beforeSend` or `sendDefaultPii: false` in a comment proves nothing. */
function stripComments(source: string): string {
  return source.replaceAll(/\/\*[\s\S]*?\*\//g, "").replaceAll(/(^|[^:])\/\/.*$/gm, "$1");
}

function dropsRequestData(source: string): boolean {
  // Either the whole request goes, or its body, cookies and headers each go.
  if (/delete\s+[\w.]+\.request\b(?!\s*\.)/.test(source)) return true;
  if (/[\w.]+\.request\s*=\s*undefined\b/.test(source)) return true;
  return ["data", "cookies", "headers"].every((part) =>
    new RegExp(
      `(delete\\s+[\\w.]+\\.request\\.${part}\\b|[\\w.]+\\.request\\.${part}\\s*=\\s*undefined\\b)`,
    ).test(source),
  );
}

/** What is wrong with the Sentry setup; an empty list means dormant or correctly scrubbed. */
function sentryScrubbingProblems(dependencies: string[], files: SentryFile[]): string[] {
  const mentioning = files.filter(
    (file) => SENTRY_CONFIG_FILE.test(file.path) || /@sentry\//.test(file.source),
  );
  if (dependencies.length === 0 && !mentioning.some((file) => /@sentry\//.test(file.source))) {
    return [];
  }
  const code = stripComments(mentioning.map((file) => file.source).join("\n"));
  const problems: string[] = [];
  if (!/\bbeforeSend\b/.test(code)) problems.push("no beforeSend hook");
  else if (!dropsRequestData(code)) {
    problems.push("beforeSend does not drop request data (delete event.request)");
  }
  if (!/\bsendDefaultPii\s*:\s*false\b/.test(code)) problems.push("sendDefaultPii is not false");
  // `(?=\S)` stops `\s*` backtracking, which would let "false" itself look like a different value.
  if (/\bsendDefaultPii\s*:\s*(?=\S)(?!false\b)/.test(code)) {
    problems.push("sendDefaultPii is not false");
  }
  return [...new Set(problems)];
}

function sentryCandidateFiles(): SentryFile[] {
  const rootFiles = readdirSync(ROOT).filter((name) => SOURCE_FILE.test(name));
  const paths = [...filesUnder("src"), ...rootFiles].filter(
    (path) =>
      SOURCE_FILE.test(path) && !/\.test\./.test(path) && !path.startsWith("src/generated/"),
  );
  return paths.map((path) => ({ path, source: read(path) }));
}

describe("AC-7 (Sentry half, C54): request data never reaches Sentry", () => {
  it("any @sentry/* dependency or import comes with sendDefaultPii false and a beforeSend that drops the request", () => {
    const dependencies = sentryDependencyNames(readJson("package.json"));
    const problems = sentryScrubbingProblems(dependencies, sentryCandidateFiles());
    expect(
      problems,
      "Sentry is present without request-data scrubbing. Set sendDefaultPii: false and add a " +
        "beforeSend that deletes event.request (NFR-04, GitHub #82). Merge only with the STORY-01.08 runtime test.",
    ).toEqual([]);
  });

  describe("the detector itself", () => {
    const COMPLIANT = `Sentry.init({ sendDefaultPii: false, beforeSend(event) { delete event.request; return event; } });`;
    const SENTRY_FILE = (source: string): SentryFile[] => [
      {
        path: "src/instrumentation.ts",
        source: `import * as Sentry from "@sentry/nextjs";\n${source}`,
      },
    ];

    it("finds Sentry packages in every dependency section and ignores look-alikes", () => {
      expect(sentryDependencyNames({ dependencies: { "@sentry/nextjs": "^11.0.0" } })).toEqual([
        "@sentry/nextjs",
      ]);
      expect(sentryDependencyNames({ devDependencies: { "@sentry/cli": "1" } })).toEqual([
        "@sentry/cli",
      ]);
      expect(
        sentryDependencyNames({ optionalDependencies: { "@sentry-internal/x": "1" } }),
      ).toEqual(["@sentry-internal/x"]);
      expect(sentryDependencyNames({ peerDependencies: { "@sentry/node": "1" } })).toEqual([
        "@sentry/node",
      ]);
      expect(sentryDependencyNames({ dependencies: { "@sentryfoo/x": "1", sentry: "1" } })).toEqual(
        [],
      );
    });

    it("is dormant with no Sentry dependency and no Sentry import", () => {
      expect(sentryScrubbingProblems([], [{ path: "src/a.ts", source: "export {};" }])).toEqual([]);
    });

    it("passes a dependency whose init drops the request and keeps sendDefaultPii false", () => {
      expect(sentryScrubbingProblems(["@sentry/nextjs"], SENTRY_FILE(COMPLIANT))).toEqual([]);
    });

    it("fails a dependency that has no init file at all", () => {
      expect(sentryScrubbingProblems(["@sentry/nextjs"], [])).toEqual([
        "no beforeSend hook",
        "sendDefaultPii is not false",
      ]);
    });

    it("fails a Sentry import with no dependency entry (hoisted or aliased install)", () => {
      expect(sentryScrubbingProblems([], SENTRY_FILE("Sentry.init({});"))).toContain(
        "no beforeSend hook",
      );
    });

    it("fails an init without beforeSend", () => {
      const problems = sentryScrubbingProblems(
        ["@sentry/nextjs"],
        SENTRY_FILE("Sentry.init({ sendDefaultPii: false });"),
      );
      expect(problems).toEqual(["no beforeSend hook"]);
    });

    it("fails a beforeSend that never touches the request", () => {
      const problems = sentryScrubbingProblems(
        ["@sentry/nextjs"],
        SENTRY_FILE("Sentry.init({ sendDefaultPii: false, beforeSend: (event) => event });"),
      );
      expect(problems).toEqual(["beforeSend does not drop request data (delete event.request)"]);
    });

    it("fails sendDefaultPii true, missing, or set from an expression", () => {
      const hook = "beforeSend(event) { delete event.request; return event; }";
      for (const flag of ["sendDefaultPii: true,", "", "sendDefaultPii: enabled,"]) {
        expect(
          sentryScrubbingProblems(
            ["@sentry/nextjs"],
            SENTRY_FILE(`Sentry.init({ ${flag} ${hook} });`),
          ),
          flag,
        ).toEqual(["sendDefaultPii is not false"]);
      }
    });

    it("does not count a beforeSend or sendDefaultPii that only appears in a comment", () => {
      const problems = sentryScrubbingProblems(
        ["@sentry/nextjs"],
        SENTRY_FILE(
          "// beforeSend: delete event.request; sendDefaultPii: false\n/* beforeSend sendDefaultPii: false */\nSentry.init({});",
        ),
      );
      expect(problems).toEqual(["no beforeSend hook", "sendDefaultPii is not false"]);
    });

    it("accepts deleting the body, cookies and headers one by one, but not only some of them", () => {
      const each = (parts: string[]) =>
        SENTRY_FILE(
          `Sentry.init({ sendDefaultPii: false, beforeSend(event) { ${parts
            .map((part) => `delete event.request.${part};`)
            .join(" ")} return event; } });`,
        );
      expect(
        sentryScrubbingProblems(["@sentry/nextjs"], each(["data", "cookies", "headers"])),
      ).toEqual([]);
      expect(sentryScrubbingProblems(["@sentry/nextjs"], each(["data"]))).toEqual([
        "beforeSend does not drop request data (delete event.request)",
      ]);
    });

    it("reads a beforeSend that lives in a separate scrubber file named by the init", () => {
      const files: SentryFile[] = [
        {
          path: "src/instrumentation.ts",
          source: `import * as Sentry from "@sentry/nextjs";\nSentry.init({ sendDefaultPii: false, beforeSend: scrub });`,
        },
        {
          path: "src/server/sentry-scrub.ts",
          source: `import type { ErrorEvent } from "@sentry/nextjs";\nexport function scrub(event: ErrorEvent) { delete event.request; return event; }`,
        },
      ];
      expect(sentryScrubbingProblems(["@sentry/nextjs"], files)).toEqual([]);
    });
  });
});
