import { resolve } from "node:path";
import { ESLint } from "eslint";
import tseslint from "typescript-eslint";
import { beforeAll, describe, expect, it } from "vitest";

// Regression guard for the lint rules that enforce architecture and NFR-10 (QLT-04). The broad
// cases (JSX text, aria-label, layering) are covered by tests/acceptance/nut-11/ac4-*.test.ts;
// this file covers the config details added in the NUT-11 review round: template literals
// (QLT-09), the plugin's default attribute excludes (STD-12), raw HTML (SEC-05) and the
// default-export override (STD-04).

const ROOT = resolve(import.meta.dirname, "..", "..");
const LITERAL = "i18next/no-literal-string";
const NO_DANGER = "react/no-danger";
const NO_DEFAULT_EXPORT = "no-restricted-exports";

let eslint: ESLint;

beforeAll(async () => {
  // Virtual files are not part of the TypeScript project, so type-aware rules are switched off.
  eslint = new ESLint({
    cwd: ROOT,
    overrideConfig: [
      tseslint.configs.disableTypeChecked,
      { languageOptions: { parserOptions: { projectService: false, project: null } } },
    ],
  });
  // The first run loads the whole project config (about 30 s); later lints take milliseconds.
  await eslint.lintText("export const warmUp = 1;\n", { filePath: "src/lib/guard-warm-up.ts" });
}, 180_000);

async function rulesReported(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).flatMap((message) =>
    message.ruleId === null ? [`PARSE: ${message.message}`] : [message.ruleId],
  );
}

const component = (jsx: string): string => `export function Probe() { return ${jsx}; }\n`;

describe("i18next/no-literal-string guard (NFR-10)", () => {
  it("QLT-09: rejects a template literal as JSX text or as a user-facing attribute", async () => {
    expect(await rulesReported("src/components/probe.tsx", component("<p>{`Save`}</p>"))).toContain(
      LITERAL,
    );
    expect(
      await rulesReported("src/components/probe.tsx", component("<p title={`Hi`}>x</p>")),
    ).toContain(LITERAL);
  });

  it("STD-12: still ignores the plugin's default attributes (style, key, width, height)", async () => {
    const jsx = '<ul style={{ color: "red" }}><li key="a" /><img width="100" height="50" /></ul>';
    const rules = await rulesReported("src/components/probe.tsx", component(jsx));
    expect(rules).not.toContain(LITERAL);
  });

  it("STD-12: still ignores the project's own attributes and class name templates", async () => {
    const jsx = '<a href="/x" className={`p-4`} data-testid="x" role="link" lang="en" />';
    const rules = await rulesReported("src/components/probe.tsx", component(jsx));
    expect(rules).not.toContain(LITERAL);
  });
});

describe("react/no-danger guard (architecture section 8)", () => {
  it("SEC-05: rejects dangerouslySetInnerHTML in a component", async () => {
    const jsx = "<div dangerouslySetInnerHTML={{ __html: html }} />";
    const rules = await rulesReported(
      "src/components/probe.tsx",
      `export function Probe({ html }: { html: string }) { return ${jsx}; }\n`,
    );
    expect(rules).toContain(NO_DANGER);
  });
});

describe("named-export guard (coding standards section 10)", () => {
  it("STD-04: rejects a default export in src/proxy.ts", async () => {
    const rules = await rulesReported("src/proxy.ts", "export default function proxy() {}\n");
    expect(rules).toContain(NO_DEFAULT_EXPORT);
  });

  it("allows the default export Next.js needs in a config file", async () => {
    const rules = await rulesReported("next.config.ts", "export default {};\n");
    expect(rules).not.toContain(NO_DEFAULT_EXPORT);
  });
});
