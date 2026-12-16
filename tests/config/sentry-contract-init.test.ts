import { describe, expect, it } from "vitest";
import { sentryContractProblems } from "../support/sentry-contract";
import { expectEveryCaseToFail, expectProblem, type Case } from "../support/sentry-assertions";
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

  const cases: Case[] = [
    ["a relative import", importer("src/app/x.ts", 'import "./../sentry.server.config";'), "T4"],
    ["an alias import", importer("src/lib/x.ts", 'import "@/sentry.server.config";'), "T4"],
    [
      "an import with the .ts extension",
      importer("src/lib/x.ts", 'import "../sentry.server.config.ts";'),
      "T4",
    ],
    [
      "an import with the .js extension",
      importer("src/lib/x.ts", 'import "../sentry.server.config.js";'),
      "T4",
    ],
    [
      "a dynamic import",
      importer("src/lib/x.ts", 'export const load = () => import("@/sentry.server.config");'),
      "T4",
    ],
    [
      "a require",
      importer("src/lib/x.js", 'module.exports = require("../sentry.server.config");'),
      "T4",
    ],
    ["a re-export", importer("src/lib/x.ts", 'export * from "@/sentry.server.config";'), "T4"],
    [
      "an import from the repository root",
      importer("scripts/boot.ts", 'import "../src/sentry.server.config";'),
      "T4",
    ],
    [
      "an import from a test helper in src",
      importer("src/test-support.ts", 'import "./sentry.server.config";'),
      "T4",
    ],
  ];
  expectEveryCaseToFail(cases);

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

describe("T4 the init file is reached only by a dynamic import in the boot function (SEC-03)", () => {
  const boot =
    (body: string, path = INSTRUMENTATION_SOURCE.path) =>
    () =>
      addFiles(makeFile(path, body));
  const REGISTER = (inner: string) =>
    `export async function register() {\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n${inner}\n  }\n}`;
  const IMPORT = '    await import("./sentry.server.config");';

  expectEveryCaseToFail([
    [
      "a static import",
      boot('import "./sentry.server.config";\nexport async function register() {}'),
      "T4",
    ],
    [
      "a static named import",
      boot('import * as config from "./sentry.server.config";\nexport const c = config;'),
      "T4",
    ],
    ["a require inside register", boot(REGISTER('    require("./sentry.server.config");')), "T4"],
    ["a dynamic import at module level", boot('await import("./sentry.server.config");'), "T4"],
    ["a dynamic import before getEnv()", boot(REGISTER(`${IMPORT}\n    getEnv();`)), "T4"],
    ["a dynamic import with no getEnv() at all", boot(REGISTER(IMPORT)), "T4"],
    [
      "a dynamic import outside the nodejs branch",
      boot(`export async function register() {\n  getEnv();\n${IMPORT}\n}`),
      "T4",
    ],
    [
      "a dynamic import in the else branch of the guard",
      boot(
        `export async function register() {\n  getEnv();\n  if (process.env.NEXT_RUNTIME === "nodejs") {} else {\n${IMPORT}\n  }\n}`,
      ),
      "T4",
    ],
    [
      "a dynamic import under a guard for another runtime",
      boot(
        `export async function register() {\n  getEnv();\n  if (process.env.NEXT_RUNTIME === "edge") {\n${IMPORT}\n  }\n}`,
      ),
      "T4",
    ],
    [
      "a dynamic import in a catch clause",
      boot(REGISTER(`    getEnv();\n    try { getEnv(); } catch {\n  ${IMPORT}\n    }`)),
      "T4",
    ],
    [
      "getEnv() only inside a catch clause",
      boot(REGISTER(`    try { throw 1; } catch { getEnv(); }\n${IMPORT}`)),
      "T4",
    ],
    [
      "a dynamic import in a function that is not register",
      boot(
        `export async function start() {\n  if (process.env.NEXT_RUNTIME === "nodejs") {\n    getEnv();\n${IMPORT}\n  }\n}`,
      ),
      "T4",
    ],
    [
      "two boot modules that both import it",
      () =>
        addFiles(
          INSTRUMENTATION_SOURCE,
          makeFile(
            "src/instrumentation-node.ts",
            `export async function boot() {\n  getEnv();\n${IMPORT}\n}`,
          ),
        ),
      "T4",
      "src/instrumentation-node.ts",
    ],
  ]);

  it("names the line of a static import", () => {
    const problems = sentryContractProblems(boot('\nimport "./sentry.server.config";')());
    expect(problems).toContainEqual(
      expect.stringMatching(
        /^T4 .*src\/instrumentation\.ts:2: a static import, re-export or require runs init at module load/,
      ),
    );
  });

  it.each([
    ["a guard written with ==", 'if (process.env.NEXT_RUNTIME == "nodejs") {'],
    ["a guard with the operands swapped", 'if ("nodejs" === process.env.NEXT_RUNTIME) {'],
    ["a guard in parentheses", 'if ((process.env.NEXT_RUNTIME === "nodejs")) {'],
  ])("accepts %s", (_title, guard) => {
    const body = `export async function register() {\n  ${guard}\n    getEnv();\n${IMPORT}\n  }\n}`;
    expect(sentryContractProblems(boot(body)())).toEqual([]);
  });

  it("accepts the node-only boot module when it is the only importer", () => {
    const node = makeFile(
      "src/instrumentation-node.ts",
      `export async function bootNode() {\n  getEnv();\n${IMPORT}\n}`,
    );
    const plain = makeFile(INSTRUMENTATION_SOURCE.path, "export async function register() {}");
    expect(sentryContractProblems(addFiles(plain, node))).toEqual([]);
  });

  it("fails a static import in the node-only boot module", () => {
    const node = makeFile("src/instrumentation-node.ts", 'import "./sentry.server.config";');
    expectProblem(addFiles(node), "T4", "src/instrumentation-node.ts");
  });
});

describe("T4 and T7 see through escaped specifiers (QLT-02)", () => {
  const escaped = (path: string, text: string) => () => addFiles(makeFile(path, text));
  const BARE = "init({ dsn: env.sentryDsn });";

  expectEveryCaseToFail([
    [
      "a bare second init behind a unicode escape",
      escaped("src/lib/other.ts", `import { init } from "\\u0040sentry/nextjs";\n${BARE}`),
      "T4",
    ],
    [
      "a bare second init behind a hex escape",
      escaped("src/lib/other.ts", `import { init } from "\\x40sentry/nextjs";\n${BARE}`),
      "T4",
    ],
    [
      "a bare second init behind a line continuation",
      escaped("src/lib/other.ts", `import { init } from "@sen\\\ntry/nextjs";\n${BARE}`),
      "T4",
    ],
    [
      "a bare second init behind an escape, seen by T5 too",
      escaped("src/lib/other.ts", `import { init } from "\\u0040sentry/nextjs";\n${BARE}`),
      "T5",
    ],
    [
      "an escaped alias import of the init file",
      escaped("src/lib/x.ts", 'import "@/sentry\\u002eserver.config";'),
      "T4",
    ],
    [
      "an escaped relative import of the init file",
      escaped("src/lib/x.ts", 'import "../sentry\\x2eserver.config";'),
      "T4",
    ],
    [
      "a require of a forbidden member behind an escape",
      escaped("src/lib/x.ts", 'export const { setUser } = require("\\u0040sentry/nextjs");'),
      "T7",
    ],
    [
      "an escaped import outside src/",
      escaped("scripts/x.ts", 'import { captureException } from "\\u0040sentry/nextjs";'),
      "T4",
    ],
  ]);

  it("leaves a file with an unrelated escape alone", () => {
    const clean = makeFile("src/lib/regex.ts", "export const digits = /\\d+/;");
    expect(sentryContractProblems(addFiles(clean))).toEqual([]);
  });
});

describe("T4 a module that is not a boot module cannot reach the init file", () => {
  it("fails a well-formed dynamic import from an ordinary module when no boot module exists", () => {
    const loader = makeFile(
      "src/lib/x.ts",
      'export async function load() {\n  getEnv();\n  await import("@/sentry.server.config");\n}',
    );
    expectProblem(addFiles(loader), "T4", "src/lib/x.ts");
  });

  it("names the boot modules in the message", () => {
    const loader = makeFile(
      "src/lib/x.ts",
      'export const f = () => import("@/sentry.server.config");',
    );
    const problems = sentryContractProblems(addFiles(loader));
    expect(problems.join("\n")).toContain("src/instrumentation.ts or src/instrumentation-node.ts");
  });
});
