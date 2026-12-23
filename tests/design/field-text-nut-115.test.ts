import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, readText } from "../support/files";
import {
  GLOBALS_CSS,
  declarations,
  parseBlocks,
  readThemeTokens,
  stripComments,
} from "./css-tokens";
import { collectSourceFiles } from "./source-files";

// NUT-115 (Q29 = A, D-038, UX 4.6 and 4.6.1): field text is 16 px below 768 px, 14 px from 768 px
// and 16 px again on a short touch screen. One token (`--fs-input`) and one utility (`field-text`)
// in globals.css; nothing per component or per screen.
//   AC-2  the switch point is 768 px, in px, the same query as --tap
//   AC-9  size set only through the token, no per-screen override on a field
//   AC-11 the landscape condition is written once, after the width rule, and leaves --tap alone

const css = readText(GLOBALS_CSS);
const tokens = readThemeTokens(css);

const WIDTH_BLOCK = "@media (min-width: 768px)";
const TOUCH_BLOCK = "@media (pointer: coarse) and (max-height: 500px) and (max-width: 1023px)";

function rootDeclarations(parent: string): Map<string, string> {
  const found = parseBlocks(css).filter(
    (block) => block.selector === ":root" && block.parents.join(" > ") === parent,
  );
  expect(found, `one :root block in ${parent}`).toHaveLength(1);
  return new Map(declarations(found[0]?.body ?? "").map(({ name, value }) => [name, value]));
}

describe("--fs-input in globals.css (AC-1, AC-2, AC-11)", () => {
  it("is 16 px at :root, 14 px from 768 px (the same px query as --tap) and 16 px on a short touch screen", () => {
    expect(tokens.light.get("--fs-input")).toBe("16px");
    expect(rootDeclarations(WIDTH_BLOCK).get("--fs-input")).toBe("14px");
    expect(rootDeclarations(TOUCH_BLOCK).get("--fs-input")).toBe("16px");
    expect(tokens.occurrences.get("--fs-input")).toEqual([
      ":root",
      `${WIDTH_BLOCK} > :root`,
      `${TOUCH_BLOCK} > :root`,
    ]);
  });

  it("switches at 768 px in px only: no max-width query, no rem or md-based query, for the token", () => {
    expect(css).not.toMatch(/max-width:\s*767/);
    expect(css).not.toMatch(/@media[^{]*48rem/);
    expect(rootDeclarations(WIDTH_BLOCK).get("--tap")).toBe("40px");
  });

  it("writes the short-touch-screen block after the width block (same specificity, the later one wins)", () => {
    const order = parseBlocks(css)
      .filter((block) => block.selector === ":root" && block.parents.length === 1)
      .map((block) => block.parents[0]);
    // parseBlocks lists inner blocks as they close; media blocks close in source order.
    expect(order.indexOf(WIDTH_BLOCK)).toBeGreaterThanOrEqual(0);
    expect(order.indexOf(TOUCH_BLOCK)).toBeGreaterThan(order.indexOf(WIDTH_BLOCK));
  });

  it("the short-touch-screen block changes the field size and padding only, never --tap", () => {
    const touch = rootDeclarations(TOUCH_BLOCK);
    expect([...touch.keys()].sort()).toEqual(["--field-py", "--fs-input"]);
    expect(touch.get("--field-py")).toBe("var(--s1)");
    expect(tokens.light.get("--field-py")).toBe("var(--s2)");
  });

  it("the condition is spelled once in the stylesheet", () => {
    const code = stripComments(css);
    expect(code.match(/pointer:\s*coarse/g)).toHaveLength(1);
    // The media condition only: a `max-height` property (a dialog, a toast) is not a copy of it.
    expect(code.match(/@media[^{]*max-height/g)).toHaveLength(1);
  });

  it("is bounded by width below the 1024 px layout breakpoint, so a tablet keeps 14 px with its keyboard open (DEF-046)", () => {
    // Phones are at most about 956 px wide in landscape; tablets start at 1024 px, the same
    // breakpoint the app shell uses (`width >= 1024px`). One px below it, no gap, no overlap.
    expect(TOUCH_BLOCK).toContain("(max-width: 1023px)");
    expect(css).toMatch(/@media \(width >= 1024px\)/);
    expect(stripComments(css).match(/@media[^{]*max-height[^{]*max-width/g)).toHaveLength(1);
  });
});

describe("the field-text utility (AC-9)", () => {
  const utility = parseBlocks(css).find((block) => block.selector === "@utility field-text");

  it("reads the size and the vertical padding from the tokens and sets line height 1.5", () => {
    expect(utility, "@utility field-text exists").toBeDefined();
    const body = (utility?.body ?? "").replaceAll(/\s+/g, "");
    expect(body).toContain("font-size:var(--fs-input);");
    expect(body).toContain("line-height:1.5;");
    expect(body).toContain("padding-block:var(--field-py);");
  });

  it("does not touch the shared text-size aliases: text-base and text-sm stay the 14 px body size", () => {
    expect(css).toMatch(/--text-base:\s*var\(--fs-body\)/);
    expect(css).toMatch(/--text-sm:\s*var\(--fs-body\)/);
  });
});

// ---- AC-9 / AC-11 scan of src -------------------------------------------------------------

const FIELD_TAGS =
  "Input|Textarea|NativeSelect|CommandInput|InputGroup\\w*|Select\\w*Trigger|AuthTextField|PasswordField|GalleryTextField|input|textarea|select";
/** A text-size utility, with or without variants: `text-sm`, `md:text-base`, `text-[16px]`, `text-(length:--x)`. */
const SIZE_UTILITY =
  /(?:^|[\s"'`{(])(?:[\w-]+:)*text-(?:(?:xs|sm|base|lg|xl|\dxl|small|body|h1|h2|input)(?![\w-])|\[\d|\(length)/;
/** The file-picker button text is not typed text (`file:text-sm` in Input); it is left out. */
const FILE_PICKER = /(?:^|[\s"'`{(])file:\S+/g;
const STYLE_SIZE = /fontSize|font-size/;

/** The opening tags of the field components in a source text, brace and quote aware. */
function fieldOpeningTags(source: string): string[] {
  const tags: string[] = [];
  const open = new RegExp(`<(?:${FIELD_TAGS})(?=[\\s/>])`, "g");
  for (const match of source.matchAll(open)) {
    let depth = 0;
    let quote = "";
    let end = match.index;
    for (; end < source.length; end += 1) {
      const char = source.charAt(end);
      if (quote !== "") {
        if (char === quote) quote = "";
      } else if (char === '"' || char === "'" || char === "`") quote = char;
      else if (char === "{") depth += 1;
      else if (char === "}") depth -= 1;
      else if (char === ">" && depth === 0 && source.charAt(end - 1) !== "=") break;
    }
    tags.push(source.slice(match.index, end + 1));
  }
  return tags;
}

function offendingFieldTags(source: string): string[] {
  return fieldOpeningTags(source).filter((tag) => {
    const own = tag.replaceAll(FILE_PICKER, " ");
    return SIZE_UTILITY.test(own) || STYLE_SIZE.test(own);
  });
}

function shippedSources(): string[] {
  return collectSourceFiles(resolve(ROOT, "src"))
    .map((path) => relative(ROOT, path).replaceAll("\\", "/"))
    .filter((path) => !/\.test\.tsx?$/.test(path));
}

describe("one source for field text size (AC-9, AC-11)", () => {
  it("no field element in src carries its own text size or font-size style", () => {
    const files = shippedSources().filter((path) => path.endsWith(".tsx"));
    expect(files.length).toBeGreaterThan(20); // not vacuous
    const found = files.flatMap((path) =>
      offendingFieldTags(readFileSync(resolve(ROOT, path), "utf8")).map(
        (tag) => `${path}: ${tag.replaceAll(/\s+/g, " ")}`,
      ),
    );
    expect(found).toEqual([]);
  });

  it("the scan sees fields (it finds the Input inside the shared components) and can fail", () => {
    const authField = readText("src/components/auth/auth-text-field.tsx");
    expect(fieldOpeningTags(authField).some((tag) => tag.startsWith("<Input"))).toBe(true);
    expect(offendingFieldTags('<Input className="text-sm" />')).toHaveLength(1);
    expect(offendingFieldTags('<input className={cn("md:text-base", x)} />')).toHaveLength(1);
    expect(offendingFieldTags('<PasswordField className="max-md:text-base" />')).toHaveLength(1);
    expect(offendingFieldTags("<Input style={{ fontSize: 16 }} />")).toHaveLength(1);
    expect(offendingFieldTags('<input className="text-[16px]" />')).toHaveLength(1);
    expect(offendingFieldTags('<Input className="w-24 text-foreground" />')).toHaveLength(0);
    expect(offendingFieldTags('<Input onChange={(e) => go(e)} className="w-24" />')).toHaveLength(
      0,
    );
  });

  it("the landscape condition is not copied into a component", () => {
    const copies = shippedSources()
      .filter((path) => path !== "src/app/globals.css")
      .filter((path) =>
        /pointer:\s*coarse|pointer-coarse|max-height:\s*500|\[@media/.test(
          readFileSync(resolve(ROOT, path), "utf8"),
        ),
      );
    expect(copies).toEqual([]);
  });
});
