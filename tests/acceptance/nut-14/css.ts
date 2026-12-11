import { readText } from "../../support/files";

// QA's own reader for src/app/globals.css (independent of tests/design/css-tokens.ts). The file has
// plain rules with one level of @media / @layer / @utility / @theme nesting, so a brace scanner is
// enough.

export const GLOBALS = "src/app/globals.css";

export interface Rule {
  /** Selector or at-rule prelude, whitespace collapsed. */
  readonly selector: string;
  /** Preludes of the enclosing blocks, outermost first. */
  readonly parents: readonly string[];
  /** Body with nested blocks removed. */
  readonly own: string;
}

export function stripComments(css: string): string {
  return css.replaceAll(/\/\*[\s\S]*?\*\//g, "");
}

export function parseRules(css: string): Rule[] {
  const text = stripComments(css);
  const rules: Rule[] = [];
  interface Open {
    selector: string;
    parents: string[];
    own: string;
  }
  const stack: Open[] = [];
  let buffer = "";
  for (const char of text) {
    if (char === "{") {
      const top = stack.at(-1);
      // Declarations written before a nested block belong to the parent.
      const cut = buffer.lastIndexOf(";");
      if (top !== undefined && cut !== -1) top.own += buffer.slice(0, cut + 1);
      const selector = buffer
        .slice(cut + 1)
        .trim()
        .replaceAll(/\s+/g, " ");
      stack.push({ selector, parents: stack.map((entry) => entry.selector), own: "" });
      buffer = "";
    } else if (char === "}") {
      const open = stack.pop();
      if (open === undefined) throw new Error("unbalanced braces in globals.css");
      open.own += buffer;
      rules.push({ selector: open.selector, parents: open.parents, own: open.own });
      buffer = "";
    } else if (char === ";" && stack.length === 0) {
      buffer = "";
    } else {
      buffer += char;
    }
  }
  if (stack.length > 0) throw new Error("unbalanced braces in globals.css");
  return rules;
}

export interface Declaration {
  readonly name: string;
  readonly value: string;
}

export function declarationsOf(own: string): Declaration[] {
  return own
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part !== "")
    .flatMap((part) => {
      const colon = part.indexOf(":");
      if (colon <= 0) return [];
      return [
        {
          name: part.slice(0, colon).trim(),
          value: part
            .slice(colon + 1)
            .trim()
            .replaceAll(/\s+/g, " "),
        },
      ];
    });
}

export function readGlobals(): string {
  return readText(GLOBALS);
}

export interface Tokens {
  readonly light: ReadonlyMap<string, string>;
  readonly dark: ReadonlyMap<string, string>;
  /** Every declaration of every custom property, with the selector path where it appears. */
  readonly where: ReadonlyMap<string, readonly string[]>;
}

export function readTokens(css: string = readGlobals()): Tokens {
  const light = new Map<string, string>();
  const dark = new Map<string, string>();
  const where = new Map<string, string[]>();
  for (const rule of parseRules(css)) {
    const path = [...rule.parents, rule.selector].join(" > ");
    for (const { name, value } of declarationsOf(rule.own)) {
      if (!name.startsWith("--")) continue;
      where.set(name, [...(where.get(name) ?? []), path]);
      if (path === ":root") light.set(name, value);
      if (path === ".dark") dark.set(name, value);
    }
  }
  return { light, dark, where };
}

/** Value of `name` in a theme with `var(--x)` chains resolved (dark falls back to light). */
export function resolve(tokens: Tokens, theme: "light" | "dark", name: string): string {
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

/** Compares `a` and `b` as (ids, classes/attributes/pseudo-classes, elements) tuples. */
export type Specificity = readonly [number, number, number];

/** Specificity of a single complex selector (no commas). `:where()` is 0; `:is/:not/:has` take the max argument. */
export function specificityOf(selector: string): Specificity {
  let ids = 0;
  let classes = 0;
  let elements = 0;
  let rest = selector;
  // Functional pseudo-classes first.
  for (;;) {
    const match = /:(where|is|not|has|matches)\(/.exec(rest);
    if (match === null) break;
    const start = match.index + match[0].length;
    let depth = 1;
    let end = start;
    while (end < rest.length && depth > 0) {
      if (rest[end] === "(") depth += 1;
      if (rest[end] === ")") depth -= 1;
      end += 1;
    }
    const inner = rest.slice(start, end - 1);
    if (match[1] !== "where") {
      const best = inner
        .split(",")
        .map((part) => specificityOf(part.trim()))
        .sort(compareSpecificity)
        .at(-1);
      if (best !== undefined) {
        ids += best[0];
        classes += best[1];
        elements += best[2];
      }
    }
    rest = rest.slice(0, match.index) + " " + rest.slice(end);
  }
  ids += (rest.match(/#[\w-]+/g) ?? []).length;
  classes += (rest.match(/\.[\w-]+/g) ?? []).length;
  classes += (rest.match(/\[[^\]]*\]/g) ?? []).length;
  const withoutAttributes = rest.replaceAll(/\[[^\]]*\]/g, " ");
  classes += (withoutAttributes.match(/(?<!:):[\w-]+/g) ?? []).length;
  elements += (withoutAttributes.match(/::[\w-]+/g) ?? []).length;
  const tags = withoutAttributes
    .replaceAll(/::?[\w-]+/g, " ")
    .replaceAll(/[#.][\w-]+/g, " ")
    .split(/[\s>+~]+/)
    .filter((part) => /^[a-z][\w-]*$/i.test(part));
  elements += tags.length;
  return [ids, classes, elements];
}

export function compareSpecificity(left: Specificity, right: Specificity): number {
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
}
