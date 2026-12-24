import { readdirSync, readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { GLOBALS_CSS, declarations, parseBlocks, stripComments } from "../../design/css-tokens";
import { collectSourceFiles } from "../../design/source-files";
import { ROOT, readText } from "../../support/files";

// NUT-115 QA (AC-1, AC-2, AC-6, AC-7, AC-9, AC-10 half A, AC-11, AC-12), black box, no browser.
// QA's own oracle: the expected numbers below are typed in from UX 4.1, 4.6 and 4.6.1, not read
// from the code under test. The stylesheet is read as text, the media queries are evaluated for a
// stated window (width, height, coarse or fine pointer) in source order, and the field box is
// worked out from the `field-text` utility (line height, vertical padding) and the border. The
// same check is then run on mutated copies of the stylesheet, so each rule is shown to bite.

interface Window {
  readonly width: number;
  readonly height: number;
  readonly coarse: boolean;
}

const css = readText(GLOBALS_CSS);

/** `true` when the media prelude matches the window; an unknown condition is an error, not false. */
function mediaMatches(prelude: string, window: Window): boolean {
  const query = prelude.replace(/^@media\s*/, "");
  return query.split(/\s+and\s+/).every((part) => {
    const match = /^\(\s*([\w-]+)\s*:\s*([\w.]+?)(?:px)?\s*\)$/.exec(part.trim());
    if (match === null) throw new Error(`unsupported media condition: ${part}`);
    const name = match[1] ?? "";
    const value = match[2] ?? "";
    switch (name) {
      case "min-width":
        return window.width >= Number(value);
      case "max-width":
        return window.width <= Number(value);
      case "min-height":
        return window.height >= Number(value);
      case "max-height":
        return window.height <= Number(value);
      case "pointer":
        return value === (window.coarse ? "coarse" : "fine");
      default:
        throw new Error(`unsupported media feature: ${name}`);
    }
  });
}

/** The `:root` custom properties that apply in this window: later source wins, as in the cascade. */
function rootTokens(source: string, window: Window): Map<string, string> {
  const tokens = new Map<string, string>();
  for (const block of parseBlocks(source)) {
    if (block.selector !== ":root") continue;
    const [media, ...deeper] = block.parents;
    if (deeper.length > 0) continue;
    if (media !== undefined && !(media.startsWith("@media") && mediaMatches(media, window)))
      continue;
    for (const { name, value } of declarations(block.body)) tokens.set(name, value);
  }
  return tokens;
}

function px(tokens: ReadonlyMap<string, string>, value: string | undefined): number {
  let current = value ?? "";
  for (let hops = 0; hops < 8; hops += 1) {
    const reference = /^var\((--[\w-]+)\)$/.exec(current);
    if (reference === null) break;
    current = tokens.get(reference[1] ?? "") ?? "";
  }
  const match = /^(\d+(?:\.\d+)?)px$/.exec(current);
  if (match === null) throw new Error(`not a px value: "${current}"`);
  return Number(match[1]);
}

interface Field {
  /** Computed `font-size` of the value text, in px. */
  readonly size: number;
  readonly line: number;
  /** The `--tap` minimum height. */
  readonly tap: number;
  /** Height the content asks for with a 1 px border (valid) and a 2 px border (invalid). */
  readonly natural: number;
  readonly naturalInvalid: number;
}

function fieldIn(source: string, window: Window): Field {
  const tokens = rootTokens(source, window);
  const utility = parseBlocks(source).find((block) => block.selector === "@utility field-text");
  const body = (utility?.body ?? "").replaceAll(/\s+/g, "");
  const size = px(tokens, /font-size:(var\(--[\w-]+\)|[\d.]+px)/.exec(body)?.[1]);
  const multiplier = Number(/line-height:([\d.]+)/.exec(body)?.[1] ?? Number.NaN);
  const padding = px(tokens, /padding-block:(var\(--[\w-]+\)|[\d.]+px)/.exec(body)?.[1]);
  const line = size * multiplier;
  return {
    size,
    line,
    tap: px(tokens, tokens.get("--tap")),
    natural: line + 2 * padding + 2 * 1,
    naturalInvalid: line + 2 * padding + 2 * 2,
  };
}

/** Everything QA expects of a stylesheet, as a list of problems (empty = holds). */
function problems(source: string): string[] {
  const found: string[] = [];
  const check = (label: string, window: Window, size: number, tap: number): void => {
    let field: Field;
    try {
      field = fieldIn(source, window);
    } catch (error) {
      found.push(`${label}: ${String(error)}`);
      return;
    }
    if (field.size !== size) found.push(`${label}: size ${String(field.size)} not ${String(size)}`);
    if (field.tap !== tap) found.push(`${label}: box ${String(field.tap)} not ${String(tap)}`);
    // Line height 1.5 (UX 7): 24 px for 16 px text, 21 px for 14 px text.
    if (field.line !== size * 1.5)
      found.push(`${label}: line height ${String(field.line)} not ${String(size * 1.5)}`);
    if (field.natural > tap) found.push(`${label}: content ${String(field.natural)} grows the box`);
    // Invalid state (2 px border): 16 px text must still fit the box. At 14 px the content is 41 px
    // in a 40 px box; that is the same on the merge-base (21 + 16 + 4), a recorded observation, so
    // exactly that figure is tolerated and nothing larger.
    const allowed = size === 14 ? Math.max(tap, 41) : tap;
    if (field.naturalInvalid > allowed)
      found.push(`${label}: invalid content ${String(field.naturalInvalid)} grows the box`);
  };
  const mouse = (width: number, height = 900): Window => ({ width, height, coarse: false });
  const touch = (width: number, height: number): Window => ({ width, height, coarse: true });

  // AC-1, AC-2: the width rule in a normal window, 767 and 768 side by side.
  for (const width of [320, 360, 390, 640, 767])
    check(`mouse ${String(width)}`, mouse(width), 16, 44);
  for (const width of [768, 820, 1024, 1280, 1920])
    check(`mouse ${String(width)}`, mouse(width), 14, 40);
  for (let width = 700; width <= 800; width += 1)
    check(`sweep ${String(width)}`, mouse(width), width < 768 ? 16 : 14, width < 768 ? 44 : 40);
  // AC-11: touch phones in landscape, and the width rule at 667 x 375.
  check("touch 844x390", touch(844, 390), 16, 40);
  check("touch 932x430", touch(932, 430), 16, 40);
  check("touch 667x375", touch(667, 375), 16, 44);
  // AC-12: tablets and desktops keep 14 px, whatever the height of a mouse window.
  check("touch 1024x768", touch(1024, 768), 14, 40);
  check("mouse 768x1024", mouse(768, 1024), 14, 40);
  check("mouse 1280x800", mouse(1280, 800), 14, 40);
  check("mouse 1280x400", mouse(1280, 400), 14, 40);
  check("mouse 1280x300", mouse(1280, 300), 14, 40);
  check("mouse 900x500", mouse(900, 500), 14, 40);
  // DEF-046 (NUT-256): a tablet whose soft keyboard shrinks the viewport keeps 14 px. The landscape
  // condition is bounded by width too: phones are at most about 956 px wide in landscape (written
  // bound: below 1024 px), tablets from 1024 px up never match it, whatever the height.
  for (const height of [800, 501, 500, 450, 400, 300])
    check(`touch 1280x${String(height)} (DEF-046)`, touch(1280, height), 14, 40);
  for (const height of [768, 500, 300])
    check(`touch 1024x${String(height)} (DEF-046)`, touch(1024, height), 14, 40);
  check("touch 1133x744 (iPad mini landscape)", touch(1133, 744), 14, 40);
  check("touch 1133x400 (iPad mini keyboard)", touch(1133, 400), 14, 40);
  // Phones in landscape keep 16 px (AC-8): the widest current iPhone is 956 x 440; 1023 is the edge.
  check("touch 956x440 (iPhone Pro Max landscape)", touch(956, 440), 16, 40);
  check("touch 1023x500 (edge of the width bound)", touch(1023, 500), 16, 40);
  check("touch 1023x300 (edge of the width bound)", touch(1023, 300), 16, 40);
  check("touch 1024x300 (just over the width bound)", touch(1024, 300), 14, 40);
  check("touch 1023x450 (edge of the width bound)", touch(1023, 450), 16, 40);
  check("touch 1024x400 (just over the width bound)", touch(1024, 400), 14, 40);
  check("touch 1023x501 (edge of the height bound)", touch(1023, 501), 14, 40);
  check("touch 767x450 (width rule, short)", touch(767, 450), 16, 44);
  check("touch 768x450 (width rule, short)", touch(768, 450), 16, 40);
  // The height condition: 500 or less switches, 501 does not; 767 stays 16 at any height.
  for (const height of [380, 450, 499, 500])
    check(`touch 844x${String(height)}`, touch(844, height), 16, 40);
  for (const height of [501, 520, 768])
    check(`touch 844x${String(height)}`, touch(844, height), 14, 40);
  check("touch 767x900", touch(767, 900), 16, 44);
  return found;
}

describe("the stylesheet gives QA's field size and box in every window (AC-1, AC-2, AC-6, AC-11, AC-12)", () => {
  it("holds for the shipped globals.css", () => {
    expect(problems(css)).toEqual([]);
  });

  it("the check evaluates the cascade (a sample of what it computes)", () => {
    expect(fieldIn(css, { width: 360, height: 900, coarse: false })).toMatchObject({
      size: 16,
      line: 24,
      tap: 44,
    });
    expect(fieldIn(css, { width: 1280, height: 800, coarse: false })).toMatchObject({
      size: 14,
      line: 21,
      tap: 40,
    });
    expect(fieldIn(css, { width: 844, height: 390, coarse: true })).toMatchObject({
      size: 16,
      natural: 34,
      naturalInvalid: 36,
    });
  });

  // Each mutant is the shipped stylesheet with one wrong change; the check must report it.
  const widthBlock =
    /@media \(min-width: 768px\) \{\s*:root \{\s*--tap: 40px;\s*--fs-input: 14px;\s*\}\s*\}/.exec(
      css,
    )?.[0] ?? "";
  const touchBlock =
    /@media \(pointer: coarse\) and \(max-height: 500px\)[^{]*\{\s*:root \{[^}]*\}\s*\}/.exec(
      css,
    )?.[0] ?? "";
  const MUTANTS: readonly (readonly [string, (source: string) => string])[] = [
    ["M3 16 px at every width", (s) => s.replace("--fs-input: 14px;", "--fs-input: 16px;")],
    [
      "M4a switch at 769 px",
      (s) =>
        s.replace(
          "(min-width: 768px) {\n  :root {\n    --tap",
          "(min-width: 769px) {\n  :root {\n    --tap",
        ),
    ],
    [
      "M4b switch at 767 px",
      (s) =>
        s.replace(
          "(min-width: 768px) {\n  :root {\n    --tap",
          "(min-width: 767px) {\n  :root {\n    --tap",
        ),
    ],
    [
      "M11 touch block before the width block",
      (s) =>
        s.replace(widthBlock, "@@W@@").replace(touchBlock, widthBlock).replace("@@W@@", touchBlock),
    ],
    [
      "M12 no pointer condition",
      (s) => s.replace("(pointer: coarse) and (max-height: 500px)", "(max-height: 500px)"),
    ],
    [
      "M15 no width bound (DEF-046: a tablet with a keyboard flips to 16 px)",
      (s) => s.replace(" and (max-width: 1023px)", ""),
    ],
    [
      "M15b width bound at 1279 px (a 1024 px tablet still flips)",
      (s) => s.replace("(max-width: 1023px)", "(max-width: 1279px)"),
    ],
    [
      "M15c width bound at 900 px (a Pro Max iPhone in landscape loses 16 px)",
      (s) => s.replace("(max-width: 1023px)", "(max-width: 900px)"),
    ],
    [
      "M15d width bound at 931 px (932 x 430 loses 16 px)",
      (s) => s.replace("(max-width: 1023px)", "(max-width: 931px)"),
    ],
    [
      "M15e width bound at 955 px (956 x 440 loses 16 px)",
      (s) => s.replace("(max-width: 1023px)", "(max-width: 955px)"),
    ],
    [
      "M15f width bound at 1024 px (a 1024 px tablet flips again)",
      (s) => s.replace("(max-width: 1023px)", "(max-width: 1024px)"),
    ],
    ["M12b max-height 600 px", (s) => s.replace("(max-height: 500px)", "(max-height: 600px)")],
    ["M12c max-height 400 px", (s) => s.replace("(max-height: 500px)", "(max-height: 400px)")],
    [
      "M13 padding not reduced in landscape",
      (s) => s.replace("--field-py: var(--s1);", "--field-py: var(--s2);"),
    ],
    [
      "M14 box height changed in landscape",
      (s) =>
        s.replace(
          "--fs-input: 16px;\n    --field-py",
          "--tap: 44px;\n    --fs-input: 16px;\n    --field-py",
        ),
    ],
    [
      "M10 line height 1.25",
      (s) => s.replace("line-height: 1.5;\n  padding-block", "line-height: 1.25;\n  padding-block"),
    ],
    ["M6 padding 12 px", (s) => s.replace("--field-py: var(--s2);", "--field-py: 12px;")],
  ];

  it.each(MUTANTS)("is red for %s", (_name, mutate) => {
    expect(widthBlock, "width block located").not.toBe("");
    expect(touchBlock, "touch block located").not.toBe("");
    const mutated = mutate(css);
    expect(mutated, "the mutation changed the stylesheet").not.toBe(css);
    expect(problems(mutated).length).toBeGreaterThan(0);
  });
});

// ---- AC-7: zoom stays possible (static half) ----------------------------------------------

function shippedSources(): string[] {
  return collectSourceFiles(resolve(ROOT, "src"))
    .map((path) => relative(ROOT, path).replaceAll("\\", "/"))
    .filter((path) => !/\.test\.tsx?$/.test(path));
}

const ZOOM_BLOCKERS = /maximum-?scale|minimum-?scale|user-?scalable/i;

describe("AC-7: nothing in src blocks zoom", () => {
  it("no maximumScale, minimumScale or userScalable (any spelling) in shipped source", () => {
    const files = shippedSources();
    expect(files.length).toBeGreaterThan(20);
    const found = files.filter((path) =>
      ZOOM_BLOCKERS.test(readFileSync(resolve(ROOT, path), "utf8")),
    );
    expect(found).toEqual([]);
  });

  it("the scan can fail (each spelling is flagged)", () => {
    for (const text of [
      "maximum-scale=1",
      "maximumScale: 1",
      "user-scalable=no",
      "userScalable: false",
      "minimum-scale=1",
    ])
      expect(ZOOM_BLOCKERS.test(text), text).toBe(true);
    expect(ZOOM_BLOCKERS.test("initialScale: 1, width: 'device-width'")).toBe(false);
  });

  it("the root layout keeps the viewport export free of scale limits", () => {
    const layout = readText("src/app/layout.tsx");
    expect(layout).toMatch(/export const viewport\b/);
    expect(layout).toContain('width: "device-width"');
    expect(layout).toContain("initialScale: 1");
  });
});

// ---- AC-9: every control in src goes through the shared component ---------------------------

describe("AC-9: no field element outside the shared components", () => {
  it("no raw input, textarea or select tag in shipped source outside src/components/ui", () => {
    const found = shippedSources()
      .filter((path) => path.endsWith(".tsx") && !path.startsWith("src/components/ui/"))
      .filter((path) =>
        /<(?:input|textarea|select)[\s/>]/.test(readFileSync(resolve(ROOT, path), "utf8")),
      );
    expect(found).toEqual([]);
  });

  it("the shared Input is the single place that writes a raw input", () => {
    const owners = shippedSources()
      .filter((path) => path.endsWith(".tsx"))
      .filter((path) => /<input[\s/>]/.test(readFileSync(resolve(ROOT, path), "utf8")));
    expect(owners).toEqual(["src/components/ui/input.tsx"]);
  });

  it("a field component keeps `min-h-(--tap)` next to field-text (the box height follows the width)", () => {
    const input = readText("src/components/ui/input.tsx");
    expect(input).toContain("field-text");
    expect(input).toContain("min-h-(--tap)");
    expect(input).toContain("aria-invalid:border-2");
  });
});

// ---- AC-10 half A: NUT-115's own tests assert nothing of NUT-107/108 -----------------------

describe("AC-10 half A: NUT-115 tests do not assert NUT-107/108 values", () => {
  // Every NUT-115 e2e spec is found by name, so a spec split off later is scanned without an edit
  // (QLT-10); the shared helper and the unit and design tests are listed.
  const OWN_FILES = [
    ...readdirSync(resolve(ROOT, "e2e"))
      .filter((name) => /^nut-115-.*\.spec\.ts$/.test(name))
      .map((name) => `e2e/${name}`),
    "e2e/support/field-text.ts",
    "tests/design/field-text-nut-115.test.ts",
    "src/components/ui/input.test.tsx",
    "src/components/ui/field-components.test.ts",
  ];
  const NUT_107 = /aria-required|all fields are required|allRequired|required-fields/i;

  it.each(OWN_FILES)("%s has no aria-required or all-required-line assertion", (path) => {
    // Comments may name the other story (the spec header does); code and strings may not.
    const code = stripComments(readText(path)).replaceAll(/^\s*\/\/.*$/gm, "");
    expect(code.length).toBeGreaterThan(200);
    expect(NUT_107.test(code), path).toBe(false);
  });

  it("the scan covers every NUT-115 e2e file, the landscape spec and the helper included", () => {
    expect(OWN_FILES).toEqual(
      expect.arrayContaining([
        "e2e/nut-115-field-text.spec.ts",
        "e2e/nut-115-field-text-landscape.spec.ts",
        "e2e/nut-115-qa-field-text.spec.ts",
        "e2e/support/field-text.ts",
      ]),
    );
  });

  it("the scan can fail", () => {
    expect(NUT_107.test('await expect(field).toHaveAttribute("aria-required", "true")')).toBe(true);
    expect(NUT_107.test('getByText("All fields are required.")')).toBe(true);
  });
});
