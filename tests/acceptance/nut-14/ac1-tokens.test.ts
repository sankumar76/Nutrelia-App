import { describe, expect, it } from "vitest";
import { filesUnder, readText } from "../../support/files";
import { parseColour, sameColour } from "./colour";
import {
  declarationsOf,
  parseRules,
  readGlobals,
  readTokens,
  resolve,
  stripComments,
  GLOBALS,
} from "./css";
import {
  ALIASES,
  DARK,
  LIGHT,
  REMOVED_TOKENS,
  SHADCN_EXPECTED,
  SHADCN_REQUIRED,
} from "./ux-tokens";

// NUT-14 AC-1 (tokens defined once for :root and .dark, mapped to shadcn variables), test cases
// AC1-01 .. AC1-06, AC1-10, AC1-11. QA's expected values live in ux-tokens.ts (own oracle).

const css = readGlobals();
const tokens = readTokens(css);

// UX 0.7.2 (Toast look, implementation note): the toast variables of the Sonner library are set at a
// specificity above Sonner's own. These four are the library's variables, not design tokens, so
// they may be declared once in this one selector, and only as a reference to a token.
const SONNER_PATH = ":root [data-sonner-toaster][data-sonner-theme]";
const SONNER_VARS = new Set(["--normal-bg", "--normal-text", "--normal-border", "--border-radius"]);

function sameValue(actual: string, expected: string): boolean {
  const normal = (value: string): string => value.toLowerCase().replaceAll(/\s+/g, "");
  if (normal(actual) === normal(expected)) return true;
  try {
    return sameColour(parseColour(actual), parseColour(expected), 0.5);
  } catch {
    return false;
  }
}

describe("AC-1: token inventory and values", () => {
  it("AC1-01 every UX token exists in :root (missing tokens are named)", () => {
    const missing = Object.keys(LIGHT).filter((name) => !tokens.light.has(name));
    expect(missing).toEqual([]);
    // Wireframe aliases (--calories) exist too.
    for (const name of Object.keys(ALIASES)) expect(tokens.light.has(name), name).toBe(true);
  });

  it("AC1-01 every token whose dark value differs is declared in .dark", () => {
    const missing = Object.keys(DARK).filter((name) => !tokens.dark.has(name));
    expect(missing).toEqual([]);
  });

  it("AC1-02 light values equal the UX values", () => {
    const wrong = Object.entries(LIGHT)
      .filter(([name, expected]) => {
        const actual = tokens.light.get(name);
        return actual === undefined || !sameValue(actual, expected);
      })
      .map(
        ([name, expected]) =>
          `${name}: expected ${expected}, got ${tokens.light.get(name) ?? "missing"}`,
      );
    expect(wrong).toEqual([]);
  });

  it("AC1-02 dark values equal the UX values (shadow from the wireframe, story assumption 4)", () => {
    const wrong = Object.entries(DARK)
      .filter(([name, expected]) => {
        const actual = tokens.dark.get(name);
        return actual === undefined || !sameValue(actual, expected);
      })
      .map(
        ([name, expected]) =>
          `${name}: expected ${expected}, got ${tokens.dark.get(name) ?? "missing"}`,
      );
    expect(wrong).toEqual([]);
  });

  it("AC1-02 --calories follows the brand colour in both themes", () => {
    expect(tokens.light.get("--calories")).toBe("var(--brand)");
    expect(sameValue(resolve(tokens, "dark", "--calories"), DARK["--brand"] ?? "")).toBe(true);
  });

  it("AC1-02 the checked values are not vacuous: a wrong value is detected", () => {
    expect(sameValue("#0f766f", "#0f766e")).toBe(false);
    expect(sameValue("#0F766E", "#0f766e")).toBe(true);
    expect(sameValue("rgba(255,255,255,.8)", "rgba(255, 255, 255, 0.8)")).toBe(true);
  });
});

describe("AC-1: defined once", () => {
  it("AC1-03 every custom property is declared at most once in :root and once in .dark, nowhere else", () => {
    const allowedPaths = new Set([
      ":root",
      ".dark",
      "@media (min-width: 768px) > :root",
      "@media (pointer: coarse) and (max-height: 500px) and (max-width: 1023px) > :root",
    ]);
    const offenders: string[] = [];
    for (const [name, paths] of tokens.where) {
      // Tailwind @theme / @utility blocks hold aliases; their literal-valued entries are checked below.
      const real = paths.filter(
        (path) => !path.startsWith("@theme") && !path.startsWith("@utility"),
      );
      for (const path of real) {
        const sanctioned = path === SONNER_PATH && SONNER_VARS.has(name);
        if (!allowedPaths.has(path) && !sanctioned) offenders.push(`${name} in "${path}"`);
      }
      for (const allowed of [":root", ".dark"]) {
        const count = real.filter((path) => path === allowed).length;
        if (count > 1) offenders.push(`${name} declared ${String(count)} times in ${allowed}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("AC1-03 the Sonner variables are set once, in the one sanctioned selector, as token references", () => {
    const rules = parseRules(css).filter((rule) => rule.selector === SONNER_PATH);
    expect(rules).toHaveLength(1);
    const declared = declarationsOf(rules[0]?.own ?? "").filter(({ name }) =>
      name.startsWith("--"),
    );
    expect(declared.map(({ name }) => name).sort()).toEqual([...SONNER_VARS].sort());
    for (const { name, value } of declared) {
      const match = /^var\((--[\w-]+)\)$/.exec(value);
      expect(match, `${name}: ${value}`).not.toBeNull();
      expect(tokens.light.has(match?.[1] ?? ""), `${name} refers to a token`).toBe(true);
    }
  });

  // D-038 / C62 (NUT-115): the old pin said "the only :root override in a media query is --tap at
  // 768 px". It now names the two overrides that exist, field text (--fs-input and the padding that
  // goes with it) and nothing else; any other token in a media query still fails here.
  it("AC1-03 the only :root overrides in a media query are --tap and --fs-input at 768 px, and --fs-input with --field-py on a short touch screen", () => {
    const media = parseRules(css).filter((rule) =>
      rule.parents.some((parent) => parent.startsWith("@media")),
    );
    const tokenRules = media.filter((rule) => rule.selector === ":root");
    expect(tokenRules.map((rule) => [rule.parents, rule.own.replaceAll(/\s+/g, "")])).toEqual([
      [["@media (min-width: 768px)"], "--tap:40px;--fs-input:14px;"],
      [
        ["@media (pointer: coarse) and (max-height: 500px) and (max-width: 1023px)"],
        "--fs-input:16px;--field-py:var(--s1);",
      ],
    ]);
  });

  it("AC1-03 no prefers-color-scheme block exists (the theme is class based)", () => {
    expect(stripComments(css)).not.toMatch(/prefers-color-scheme/);
  });

  it("AC1-03 .dark holds no token that is absent from :root", () => {
    const extra = [...tokens.dark.keys()].filter((name) => !tokens.light.has(name));
    expect(extra).toEqual([]);
  });

  it("AC1-03 Tailwind @theme entries alias tokens and are never a second literal colour", () => {
    const theme = parseRules(css).filter((rule) => rule.selector.startsWith("@theme"));
    expect(theme.length).toBeGreaterThan(0);
    const literal = theme
      .flatMap((rule) => rule.own.split(";"))
      .map((entry) => entry.trim())
      .filter((entry) => /^--color-[\w-]+\s*:/.test(entry))
      .filter((entry) => !/:\s*var\(--[\w-]+\)\s*$/.test(entry));
    expect(literal).toEqual([]);
  });

  it("AC1-04 removed tokens are absent and the stale coding-standards examples appear nowhere (D-012)", () => {
    const present = REMOVED_TOKENS.filter((name) => tokens.where.has(name) || css.includes(name));
    expect(present).toEqual([]);
    for (const stale of ["#22c55e", "#3b82f6"]) expect(css.toLowerCase()).not.toContain(stale);
  });
});

describe("AC-1: shadcn mapping", () => {
  it("AC1-05 the required shadcn variables alias the named tokens (aliases, never copied hex)", () => {
    const wrong = Object.entries(SHADCN_REQUIRED)
      .filter(([variable, token]) => tokens.light.get(variable) !== `var(${token})`)
      .map(
        ([variable, token]) =>
          `${variable}: expected var(${token}), got ${tokens.light.get(variable) ?? "missing"}`,
      );
    expect(wrong).toEqual([]);
    // shadcn variables are not re-declared in .dark (they follow the tokens through var()).
    const redeclared = Object.keys(SHADCN_REQUIRED).filter((variable) => tokens.dark.has(variable));
    expect(redeclared).toEqual([]);
  });

  it("AC1-05 every --sidebar-* variable is an alias of a --nav-* token or --brand-ink", () => {
    const sidebar = [...tokens.light].filter(([name]) => name.startsWith("--sidebar"));
    expect(sidebar.length).toBeGreaterThanOrEqual(8);
    const bad = sidebar.filter(([, value]) => !/^var\(--(nav-[\w-]+|brand-ink)\)$/.test(value));
    expect(bad).toEqual([]);
  });

  it("AC1-05 --radius is 12 px (12px or 0.75rem)", () => {
    expect(["12px", "0.75rem"]).toContain(tokens.light.get("--radius"));
  });

  it("AC1-06 the other shadcn variables follow UX section 7 usage (--input is the field border)", () => {
    const wrong = Object.entries(SHADCN_EXPECTED)
      .filter(([variable, token]) => tokens.light.get(variable) !== `var(${token})`)
      .map(
        ([variable, token]) =>
          `${variable}: expected var(${token}), got ${tokens.light.get(variable) ?? "missing"}`,
      );
    expect(wrong).toEqual([]);
  });

  it("AC1-06 --card is a surface token", () => {
    expect(tokens.light.get("--card")).toMatch(/^var\(--surface(-solid)?\)$/);
  });
});

describe("AC-1: scale tokens and sources", () => {
  it("AC1-10 type, weight, spacing and tap variables", () => {
    const expected: Record<string, string> = {
      "--fs-h1": "24px",
      "--fs-h2": "18px",
      "--fs-body": "14px",
      "--fs-small": "12px",
      "--fw-regular": "400",
      "--fw-semibold": "600",
      "--fw-bold": "700",
      "--s1": "4px",
      "--s2": "8px",
      "--s3": "12px",
      "--s4": "16px",
      "--s5": "24px",
      "--s6": "32px",
      "--s7": "48px",
      "--s8": "64px",
      "--tap": "44px",
      "--fs-input": "16px",
    };
    for (const [name, value] of Object.entries(expected))
      expect(tokens.light.get(name), name).toBe(value);
  });

  it("AC1-11 components.json holds no colour tokens and globals.css is the only stylesheet under src", () => {
    expect(readText("components.json")).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    const sheets = filesUnder("src").filter((file) => /\.(css|scss|sass|less)$/.test(file));
    expect(sheets).toEqual([GLOBALS]);
  });
});
