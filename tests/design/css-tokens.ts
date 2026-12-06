import { readText } from "../support/files";

// Reads the design tokens out of src/app/globals.css (the single source, ADR-005). A small brace
// scanner is enough: the file has plain rules and one level of @media / @layer nesting.

export const GLOBALS_CSS = "src/app/globals.css";

export interface CssBlock {
  /** Selector or at-rule prelude, for example `:root`, `.dark` or `@media (min-width: 768px)`. */
  readonly selector: string;
  /** Selectors of the enclosing blocks, outermost first. */
  readonly parents: readonly string[];
  readonly body: string;
}

export function stripComments(css: string): string {
  return css.replaceAll(/\/\*[\s\S]*?\*\//g, "");
}

/** Every `{ ... }` block in the stylesheet with its selector path, innermost blocks included. */
export function parseBlocks(css: string): CssBlock[] {
  const text = stripComments(css);
  const blocks: CssBlock[] = [];
  const stack: { selector: string; start: number; parents: string[] }[] = [];
  let preludeStart = 0;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === "{") {
      const selector = text.slice(preludeStart, index).trim().replaceAll(/\s+/g, " ");
      stack.push({ selector, start: index + 1, parents: stack.map((entry) => entry.selector) });
      preludeStart = index + 1;
    } else if (char === "}") {
      const open = stack.pop();
      if (open === undefined) throw new Error("unbalanced braces in the stylesheet");
      blocks.push({
        selector: open.selector,
        parents: open.parents,
        body: text.slice(open.start, index),
      });
      preludeStart = index + 1;
    } else if (char === ";" && stack.length === 0) {
      preludeStart = index + 1;
    }
  }
  if (stack.length > 0) throw new Error("unbalanced braces in the stylesheet");
  return blocks;
}

/** Custom property declarations (`--name: value;`) directly in a block body (not nested blocks). */
export function declarations(body: string): { name: string; value: string }[] {
  const direct = removeNestedBlocks(body);
  return [...direct.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].flatMap((match) =>
    match[1] !== undefined && match[2] !== undefined
      ? [{ name: match[1], value: match[2].trim().replaceAll(/\s+/g, " ") }]
      : [],
  );
}

function removeNestedBlocks(body: string): string {
  let depth = 0;
  let result = "";
  for (const char of body) {
    if (char === "{") depth += 1;
    else if (char === "}") depth -= 1;
    else if (depth === 0) result += char;
  }
  return result;
}

export interface ThemeTokens {
  /** Declarations of the top-level `:root` block (light values). */
  readonly light: ReadonlyMap<string, string>;
  /** Declarations of the top-level `.dark` block (only tokens whose dark value differs). */
  readonly dark: ReadonlyMap<string, string>;
  /** Every declaration of `name` in the whole stylesheet, per selector path (for "defined once"). */
  readonly occurrences: ReadonlyMap<string, readonly string[]>;
}

export function readThemeTokens(css: string = readText(GLOBALS_CSS)): ThemeTokens {
  const light = new Map<string, string>();
  const dark = new Map<string, string>();
  const occurrences = new Map<string, string[]>();
  for (const block of parseBlocks(css)) {
    const path = [...block.parents, block.selector].join(" > ");
    for (const { name, value } of declarations(block.body)) {
      occurrences.set(name, [...(occurrences.get(name) ?? []), path]);
      if (path === ":root") light.set(name, value);
      if (path === ".dark") dark.set(name, value);
    }
  }
  return { light, dark, occurrences };
}

/** Resolves `var(--x)` chains for one theme; dark falls back to the light value of a token. */
export function resolveToken(tokens: ThemeTokens, theme: "light" | "dark", name: string): string {
  const seen = new Set<string>();
  let current = name;
  for (;;) {
    if (seen.has(current)) throw new Error(`circular token reference at ${current}`);
    seen.add(current);
    const raw =
      (theme === "dark" ? tokens.dark.get(current) : undefined) ?? tokens.light.get(current);
    if (raw === undefined) throw new Error(`token ${current} is not defined (needed for ${name})`);
    const alias = /^var\((--[\w-]+)\)$/.exec(raw);
    if (alias?.[1] === undefined) return raw;
    current = alias[1];
  }
}
