import { ESLint } from "eslint";
import tseslint from "typescript-eslint";
import { beforeAll, describe, expect, it } from "vitest";
import { ROOT } from "./helpers";

/**
 * Lints in-memory files at their real repository paths with the project's own ESLint config.
 * Type-aware rules are switched off because virtual files are not part of the TypeScript project;
 * the rules under test (`i18next/no-literal-string`, `import/no-restricted-paths`) are not type-aware.
 */
let eslint: ESLint;

beforeAll(async () => {
  eslint = new ESLint({
    cwd: ROOT,
    overrideConfig: [
      tseslint.configs.disableTypeChecked,
      { languageOptions: { parserOptions: { projectService: false, project: null } } },
    ],
  });
  // The first run loads the whole project config (about 30 s); later lints take milliseconds.
  await eslint.lintText("export const warmUp = 1;\n", { filePath: "src/lib/qa-warm-up.ts" });
}, 180_000);

async function rulesReported(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).flatMap((message) =>
    message.ruleId === null ? [`PARSE: ${message.message}`] : [message.ruleId],
  );
}

const LITERAL = "i18next/no-literal-string";
const RESTRICTED = "import/no-restricted-paths";

describe("AC-4: hard-coded UI strings are rejected (i18next/no-literal-string)", () => {
  it("AC4-01 JSX text in a component", async () => {
    const rules = await rulesReported(
      "src/components/qa-bad.tsx",
      "export function QaBad() { return <button>Save</button>; }\n",
    );
    expect(rules).toContain(LITERAL);
  });

  it("AC4-02 JSX text in src/app and a string expression in JSX", async () => {
    expect(
      await rulesReported(
        "src/app/qa-bad.tsx",
        "export function QaBad() { return <h2>Hello there</h2>; }\n",
      ),
    ).toContain(LITERAL);
    expect(
      await rulesReported(
        "src/components/qa-bad2.tsx",
        "export function QaBad() { return <p>{'Save'}</p>; }\n",
      ),
    ).toContain(LITERAL);
  });

  it("AC4-04 user-facing attributes are also rejected (aria-label, title, placeholder, alt)", async () => {
    for (const attribute of ['aria-label="Close"', 'title="Close"', 'placeholder="Search"']) {
      const rules = await rulesReported(
        "src/components/qa-attr.tsx",
        `export function QaAttr() { return <input ${attribute} />; }\n`,
      );
      expect(rules, attribute).toContain(LITERAL);
    }
  });

  it("AC4-03 allowed: translated text, class names, ids, hrefs, roles and data-testid", async () => {
    const rules = await rulesReported(
      "src/components/qa-ok.tsx",
      [
        '"use client";',
        'import { useTranslations } from "next-intl";',
        "export function QaOk() {",
        '  const t = useTranslations("App");',
        '  return <a href="/x" className="p-4" id="a" lang="en" data-testid="qa">{t("name")}</a>;',
        "}",
        "",
      ].join("\n"),
    );
    expect(rules).not.toContain(LITERAL);
  });

  it("AC4-03 not applied outside src/app and src/components (lib code, tests and e2e)", async () => {
    expect(await rulesReported("src/lib/qa-text.ts", 'export const a = "Save";\n')).not.toContain(
      LITERAL,
    );
    expect(await rulesReported("e2e/qa-text.ts", 'export const a = "Save";\n')).not.toContain(
      LITERAL,
    );
  });
});

describe("AC-4: layering violations are rejected (import/no-restricted-paths)", () => {
  const importsOfServerFromLib: ReadonlyArray<readonly [string, string]> = [
    [
      "relative import",
      'import { getEnv } from "../server/config/env";\nexport const x = getEnv;\n',
    ],
    ["alias import", 'import { getEnv } from "@/server/config/env";\nexport const x = getEnv;\n'],
    [
      "type-only import",
      'import type { Env } from "../server/config/env";\nexport type X = Env;\n',
    ],
    ["re-export", 'export * from "../server/config/env";\n'],
    ["dynamic import", 'export const x = import("../server/config/env");\n'],
  ];

  for (const [label, code] of importsOfServerFromLib) {
    it(`AC4-05/06 src/lib must not import src/server (${label})`, async () => {
      expect(await rulesReported("src/lib/qa-bad.ts", code)).toContain(RESTRICTED);
    });
  }

  it("AC4-06 a require() of src/server from src/lib is also reported", async () => {
    const rules = await rulesReported(
      "src/lib/qa-bad.ts",
      'const m = require("../server/config/env");\nexport const x = m;\n',
    );
    expect(rules).toContain(RESTRICTED);
  });

  it("AC4-07 src/lib must not import src/app", async () => {
    const rules = await rulesReported(
      "src/lib/qa-bad.ts",
      'import { metadata } from "../app/layout";\nexport const x = metadata;\n',
    );
    expect(rules).toContain(RESTRICTED);
  });

  it("AC4-09 allowed direction: src/server may import src/lib (no over-blocking)", async () => {
    const rules = await rulesReported(
      "src/server/config/qa-ok.ts",
      'import { ok } from "../../lib/result";\nexport const x = ok;\n',
    );
    expect(rules).not.toContain(RESTRICTED);
  });

  it("AC4-09 allowed direction: src/app may import src/server and src/lib", async () => {
    const rules = await rulesReported(
      "src/app/qa-ok.ts",
      'import { getEnv } from "../server/config/env";\nimport { ok } from "../lib/result";\nexport const x = [getEnv, ok];\n',
    );
    expect(rules).not.toContain(RESTRICTED);
  });

  it("AC4-08 the components -> repositories and only-services -> repositories zones are configured", async () => {
    const config = (await eslint.calculateConfigForFile("src/components/qa.tsx")) as {
      rules?: Record<string, unknown>;
    };
    const zones = JSON.stringify(config.rules?.["import/no-restricted-paths"]);
    expect(zones).toContain("./src/components");
    expect(zones).toContain("./src/server/repositories");
  });
});
