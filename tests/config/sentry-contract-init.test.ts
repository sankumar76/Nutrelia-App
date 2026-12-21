import { describe, expect, it } from "vitest";
import { sentryContractProblems } from "../support/sentry-contract";
import {
  expectBootProblem,
  expectEveryBootCaseToFail,
  expectEveryCaseToFail,
  expectProblem,
  type BootCase,
} from "../support/sentry-assertions";
import { REASON } from "../support/sentry-contract-core";
import {
  COMPLIANT,
  COMPLIANT_BODY,
  COMPLIANT_CALL,
  IMPORTS,
  INSTRUMENTATION_SOURCE,
  SERVER_CONFIG,
  addFiles,
  makeFile,
  makeInitFile,
  makeRepository,
  repositoryWith,
} from "../support/sentry-fixtures";

// Rule T4 of the C54 (a) tripwire (architecture section 8 "Sentry contract", S2; amended in v1.0.17,
// #101 F1, F2, F5): exactly one `init` call, in src/sentry.server.config.ts, which only
// src/instrumentation.ts imports; no `@sentry/` import outside src/; `init` only as the direct
// callee of that call. Every rule and every indirect shape has a fixture that must fail.

const START = "src/lib/start.ts";
const NAMED = 'import { init } from "@sentry/nextjs";';
const NAMESPACE = 'import * as Sentry from "@sentry/nextjs";';

describe("T4 one init, in one file", () => {
  const compliantAt = (path: string) => () => addFiles(makeInitFile(COMPLIANT_BODY, { path }));

  expectEveryCaseToFail([
    [
      "a compliant init plus a bare second init in one file (QLT-01, P7)",
      () =>
        repositoryWith(
          makeFile(SERVER_CONFIG, `${COMPLIANT.source}\ninit({ dsn: env.sentryDsn });`),
        ),
      "T4",
    ],
    [
      "a second compliant init in the same file",
      () => repositoryWith(makeFile(SERVER_CONFIG, `${COMPLIANT.source}\n${COMPLIANT_CALL}`)),
      "T4",
    ],
    ["a compliant init in another src file", compliantAt("src/lib/sentry.ts"), "T4"],
    [
      "a compliant init in instrumentation.ts (an Edge branch, QLT-R2-04)",
      compliantAt("src/instrumentation.ts"),
      "T4",
    ],
    [
      "a compliant init in a root sentry.server.config.ts",
      compliantAt("sentry.server.config.ts"),
      "T4",
    ],
    [
      "a compliant init in a root sentry.edge.config.ts",
      compliantAt("sentry.edge.config.ts"),
      "T4",
    ],
    ["a compliant init outside src/ (F2)", compliantAt("scripts/worker.ts"), "T4"],
    [
      "a bare init in another file (P8)",
      () =>
        addFiles(
          makeFile("sentry.server.config.ts", `${NAMESPACE}\nSentry.init({ dsn: env.sentryDsn });`),
        ),
      "T4",
    ],
    [
      "no init at all while Sentry is present",
      () =>
        repositoryWith(
          makeFile(
            SERVER_CONFIG,
            'import { captureException } from "@sentry/nextjs";\nexport const c = captureException;',
          ),
        ),
      "T4",
      SERVER_CONFIG,
    ],
    [
      "no init file at all while Sentry is a dependency",
      () => makeRepository({ files: [] }),
      "T4",
      SERVER_CONFIG,
    ],
  ]);

  it("names the line of the second init call", () => {
    const problems = sentryContractProblems(
      repositoryWith(makeFile(SERVER_CONFIG, `${COMPLIANT.source}\ninit({});`)),
    );
    expect(problems).toContainEqual(
      expect.stringMatching(/^T4 .*src\/sentry\.server\.config\.ts:\d+: a second init call/),
    );
  });

  it("passes the contract's single init, with instrumentation.ts as its importer", () => {
    expect(sentryContractProblems(addFiles(INSTRUMENTATION_SOURCE))).toEqual([]);
  });
});

describe("T4 the init file is imported only by src/instrumentation.ts", () => {
  const importer = (path: string, text: string) => () =>
    addFiles(INSTRUMENTATION_SOURCE, makeFile(path, text));

  const cases: BootCase[] = [
    [
      "a relative import",
      importer("src/app/x.ts", 'import "./../sentry.server.config";'),
      REASON.notBoot,
      "src/app/x.ts",
    ],
    [
      "an alias import",
      importer("src/lib/x.ts", 'import "@/sentry.server.config";'),
      REASON.notBoot,
      "src/lib/x.ts",
    ],
    [
      "an import with the .ts extension",
      importer("src/lib/x.ts", 'import "../sentry.server.config.ts";'),
      REASON.notBoot,
      "src/lib/x.ts",
    ],
    [
      "an import with the .js extension",
      importer("src/lib/x.ts", 'import "../sentry.server.config.js";'),
      REASON.notBoot,
      "src/lib/x.ts",
    ],
    [
      "a dynamic import",
      importer("src/lib/x.ts", 'export const load = () => import("@/sentry.server.config");'),
      REASON.notBoot,
      "src/lib/x.ts",
    ],
    [
      "a require",
      importer("src/lib/x.js", 'module.exports = require("../sentry.server.config");'),
      REASON.notBoot,
      "src/lib/x.js",
    ],
    [
      "a re-export",
      importer("src/lib/x.ts", 'export * from "@/sentry.server.config";'),
      REASON.notBoot,
      "src/lib/x.ts",
    ],
    [
      "an import from the repository root",
      importer("scripts/boot.ts", 'import "../src/sentry.server.config";'),
      REASON.notBoot,
      "scripts/boot.ts",
    ],
    [
      "an import from a test helper in src",
      importer("src/test-support.ts", 'import "./sentry.server.config";'),
      REASON.notBoot,
      "src/test-support.ts",
    ],
  ];
  expectEveryBootCaseToFail(cases);

  it("lets instrumentation.ts import it dynamically, as the contract's boot function does", () => {
    expect(sentryContractProblems(addFiles(INSTRUMENTATION_SOURCE))).toEqual([]);
  });

  it("does not mistake another module with the same file name for the init file", () => {
    const other = makeFile("src/lib/x.ts", 'import "./sentry.server.config";');
    expect(sentryContractProblems(addFiles(INSTRUMENTATION_SOURCE, other))).toEqual([]);
  });
});

describe("T4 no @sentry/ import outside src/", () => {
  const outside = (path: string, text: string) => () => addFiles(makeFile(path, text));
  const CAPTURE =
    'import { captureException } from "@sentry/nextjs";\nexport const c = captureException;';

  expectEveryCaseToFail([
    ["a script", outside("scripts/report.ts", CAPTURE), "T4"],
    [
      "a root config file",
      outside(
        "next.config.ts",
        'import { withSentryConfig } from "@sentry/nextjs";\nexport default withSentryConfig({});',
      ),
      "T4",
    ],
    ["a Prisma seed file", outside("prisma/seed/sentry.ts", CAPTURE), "T4"],
    [
      "a require in a root .js file",
      outside("tools.cjs", 'module.exports = require("@sentry/nextjs");'),
      "T4",
    ],
    ["a file in a directory called generated", outside("lib/generated/s.ts", CAPTURE), "T4"],
  ]);
});

describe("T4 init only as the direct callee of the one call", () => {
  const alone = (text: string) => () =>
    addFiles(makeFile(START, `${NAMED}\n${NAMESPACE}\n${text}`));
  const NO_CALL_WORDS = /without being called directly/;

  const indirect: Array<[string, string]> = [
    ["a local alias of init", "const start = init;\nstart({});"],
    ["a local alias of Sentry.init", "const start = Sentry.init;\nstart({});"],
    ['a local alias of Sentry["init"]', 'const start = Sentry["init"];\nstart({});'],
    ["init.call", "init.call(undefined, {});"],
    ["init.apply", "init.apply(undefined, [{}]);"],
    ["Sentry.init.call", "Sentry.init.call(undefined, {});"],
    ["Sentry.init.apply", "Sentry.init.apply(undefined, [{}]);"],
    ["Sentry.init.bind", "Sentry.init.bind(undefined)({});"],
    ["a comma callee (0, init)", "(0, init)({});"],
    ["a comma callee (0, Sentry.init)", "(0, Sentry.init)({});"],
    ["a cast callee", "(init as (o: object) => void)({});"],
    ["a property holder", "const holder = { init };\nholder.init({});"],
    [
      "a property holder of Sentry.init",
      "const holder = { start: Sentry.init };\nholder.start({});",
    ],
    ["an array holder", "[init][0]({});"],
    ["a re-export wrapper (SEC-R2-01 Q5)", "export { init };"],
    ["a renamed re-export wrapper", "export { init as start };"],
    ["a default re-export", "export { init as default };"],
    ["export default init", "export default init;"],
    ["export default Sentry.init", "export default Sentry.init;"],
    ["init passed to a function (boot(init))", "boot(init);"],
    ["Sentry.init passed to a function", "boot(Sentry.init);"],
    ["init returned from a function", "export function get() { return init; }"],
    ["init in a conditional", "const start = flag ? init : undefined;\nstart?.({});"],
    ["a tagged template", "init`x`;"],
    ["new init", "new init({});"],
    ["init as a type query", "export type Start = typeof init;"],
  ];

  it.each(indirect)("fails %s, naming the file and line", (_title, text) => {
    const problems = sentryContractProblems(alone(text)());
    expect(problems).toContainEqual(
      expect.stringMatching(new RegExp(`^T4 .*${START}:\\d+: .*${NO_CALL_WORDS.source}`)),
    );
  });

  it.each([
    ["(init)({})", "(init)({});"],
    ["init!({})", "init!({});"],
    ["(init!)({})", "(init!)({});"],
    ["(Sentry.init)({})", "(Sentry.init)({});"],
    ["Sentry.init!({})", "Sentry.init!({});"],
    ['(Sentry["init"])({})', '(Sentry["init"])({});'],
    ["init?.({})", "init?.({});"],
  ])(
    "looks through the callee %s: it is a call, checked as one (T5), not an indirect use",
    (_title, text) => {
      const problems = sentryContractProblems(alone(text)());
      expect(problems).toContainEqual(expect.stringMatching(new RegExp(`^T5 .*${START}`)));
      expect(problems.filter((problem) => NO_CALL_WORDS.test(problem))).toEqual([]);
    },
  );

  it.each(["(init)", "init!", "(init!)", "Sentry.init!", "(Sentry.init)"])(
    "accepts the contract's init call written as %s(...)",
    (callee) => {
      const source = `${NAMESPACE}\n${COMPLIANT.source.replace("init({", `${callee}({`)}`;
      expect(sentryContractProblems(repositoryWith(makeFile(SERVER_CONFIG, source)))).toEqual([]);
    },
  );

  it("does not mistake an export named init for the Sentry init", () => {
    const renamed = `${COMPLIANT.source}\nconst ready = 1;\nexport { ready as init };`;
    expect(sentryContractProblems(repositoryWith(makeFile(SERVER_CONFIG, renamed)))).toEqual([]);
  });

  it("does not count a property called init on another object", () => {
    const other = `${COMPLIANT.source}\nexport const run = () => worker.init({});`;
    expect(sentryContractProblems(repositoryWith(makeFile(SERVER_CONFIG, other)))).toEqual([]);
  });

  it("checks the init file on its own: an indirect use there fails too", () => {
    const withAlias = `${COMPLIANT.source}\nconst start = init;\nexport { start };`;
    expectProblem(repositoryWith(makeFile(SERVER_CONFIG, withAlias)), "T4", SERVER_CONFIG);
  });

  it("is not fooled by an init that only appears in a comment or a string", () => {
    const quiet = `${NAMED}\n// const start = init;\nexport const note = "export { init }";`;
    expect(sentryContractProblems(addFiles(makeFile(START, quiet)))).toEqual([]);
  });
});

describe("T4 the init argument is an object literal", () => {
  it("fails an init argument that is not a literal", () => {
    expectProblem(
      repositoryWith(makeFile(SERVER_CONFIG, `${IMPORTS}\ninit(options);`)),
      "T4",
      SERVER_CONFIG,
    );
  });

  it("fails an init without an argument", () => {
    expectProblem(
      repositoryWith(makeFile(SERVER_CONFIG, `${IMPORTS}\ninit();`)),
      "T4",
      SERVER_CONFIG,
    );
  });
});

describe("T4 a module that is not a boot module cannot reach the init file", () => {
  it("fails a well-formed dynamic import from an ordinary module when no boot module exists", () => {
    const loader = makeFile(
      "src/lib/x.ts",
      'export async function load() {\n  getEnv();\n  await import("@/sentry.server.config");\n}',
    );
    expectBootProblem(addFiles(loader), REASON.notBoot, "src/lib/x.ts");
  });

  it("names the boot modules in the message", () => {
    const loader = makeFile(
      "src/lib/x.ts",
      'export const f = () => import("@/sentry.server.config");',
    );
    const problems = sentryContractProblems(addFiles(loader));
    // v1.0.21 (SEC-R2-02): only src/instrumentation.ts is a boot module until instrumentation-node.ts
    // is created with its own checks.
    expect(problems.join("\n")).toContain("may be imported only by src/instrumentation.ts");
  });
});
