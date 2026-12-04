import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  createLintProbe,
  LINT_TEST_TIMEOUT_MS,
  LINT_WARM_UP_TIMEOUT_MS,
  type LintProbe,
} from "./eslint-probe";

// Regression guard for the lint rules that enforce architecture and NFR-10 (QLT-04). The broad
// cases (JSX text, aria-label, layering) are covered by tests/acceptance/nut-11/ac4-*.test.ts;
// this file covers the config details added in the NUT-11 review round: template literals
// (QLT-09), the plugin's default attribute excludes (STD-12), raw HTML (SEC-05) and the
// default-export override (STD-04).

const LITERAL = "i18next/no-literal-string";
const NO_DANGER = "react/no-danger";
const NO_DEFAULT_EXPORT = "no-restricted-exports";

// Shared budgets (tests/lint/eslint-probe.ts): lints take milliseconds after the warm-up, but a
// machine loaded by other processes must not turn a green suite red (DEF-001).
vi.setConfig({ testTimeout: LINT_TEST_TIMEOUT_MS });

let rulesReported: LintProbe["rulesReported"];

beforeAll(async () => {
  ({ rulesReported } = await createLintProbe());
}, LINT_WARM_UP_TIMEOUT_MS);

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
