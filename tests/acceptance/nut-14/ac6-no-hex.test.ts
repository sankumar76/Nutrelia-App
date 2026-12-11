import { describe, expect, it } from "vitest";
import { findHexColours } from "../../design/hex-scan";
import { filesUnder, readText } from "../../support/files";
import { GLOBALS } from "./css";

// NUT-14 AC-6 (negative): the "no hex outside globals.css" check, test cases AC6-01 .. AC6-06.
// QA runs its own scanner (the AC's wording) next to the developer's `findHexColours`, over the same
// input table, so a regression in either one shows up as a disagreement. The negative fixtures are
// strings inside this test, never files under src (the real scan must stay green).

/**
 * AC-6 definition: 3, 4, 6 or 8 hex digits after `#`, not followed by a word character or `-`,
 * not preceded by `&` or a word character; `url(#id)` references are not colours.
 */
const COLOUR_LITERAL =
  /(?<![&\w])(?<!url\(["']?)#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})(?![\w-])/gi;

function qaScan(source: string): string[] {
  return [...source.matchAll(COLOUR_LITERAL)].map((match) => match[0]);
}

type Verdict = "flag" | "clean" | "known-limit" | "dev-limit";

interface Case {
  readonly label: string;
  readonly source: string;
  readonly verdict: Verdict;
}

const CASES: readonly Case[] = [
  // AC6-02: every colour literal form in both cases must be flagged.
  { label: "3 digits lower", source: 'const c = "#fff";', verdict: "flag" },
  { label: "3 digits upper", source: 'const c = "#FFF";', verdict: "flag" },
  { label: "4 digits", source: 'const c = "#ffff";', verdict: "flag" },
  { label: "6 digits lower", source: 'const c = "#ffffff";', verdict: "flag" },
  { label: "6 digits upper", source: 'const c = "#FFFFFF";', verdict: "flag" },
  { label: "8 digits", source: 'const c = "#ffffff80";', verdict: "flag" },
  {
    label: "tailwind arbitrary value",
    source: '<i className="dark:bg-[#0b1220]" />',
    verdict: "flag",
  },
  { label: "svg fill", source: '<rect fill="#0d9488" />', verdict: "flag" },
  { label: "css declaration", source: "a { color: #0f766e; }", verdict: "flag" },
  { label: "style prop", source: 'style={{ color: "#0f766e" }}', verdict: "flag" },
  { label: "template literal", source: "const c = `#0f766e`;", verdict: "flag" },
  // AC6-05: must not be flagged (AC-6 wording).
  { label: "anchor with a hyphen", source: '<a href="#add-food">', verdict: "clean" },
  { label: "longer anchor", source: '<a href="#accessibility">', verdict: "clean" },
  { label: "main-content anchor", source: '<a href="#main-content">', verdict: "clean" },
  { label: "a11y anchor", source: '<a href="#a11y">', verdict: "clean" },
  { label: "decimal anchor", source: '<a href="#decimal">', verdict: "clean" },
  { label: "decimal entity", source: "It&#39;s fine", verdict: "clean" },
  { label: "hex entity", source: "It&#x27;s fine", verdict: "clean" },
  { label: "svg url reference", source: '<rect fill="url(#a1b2)" />', verdict: "clean" },
  { label: "css var reference", source: "color: var(--brand);", verdict: "clean" },
  { label: "two-digit issue reference", source: "// see #13", verdict: "clean" },
  { label: "five-digit issue reference", source: "// see #12345", verdict: "clean" },
  // Outside the AC-6 wording (it names the unquoted url(#id) only): a quoted reference whose id is
  // itself 4 hex letters. QA's scanner is clean; the developer's scanner flags it (observation OBS-1,
  // Sev-4, a false positive that only bites an id like "a1b2" in a quoted url()).
  { label: "quoted svg url reference", source: "fill: url('#a1b2')", verdict: "dev-limit" },
  // Documented limits: indistinguishable from a colour literal by shape.
  {
    label: "anchor that is exactly 4 hex letters",
    source: '<a href="#face">',
    verdict: "known-limit",
  },
  {
    label: "three-digit issue reference in a comment (Sev-4 observation)",
    source: "// issue #123",
    verdict: "known-limit",
  },
];

describe("AC-6: the check on strings (QA scanner and the developer's findHexColours)", () => {
  it.each(CASES)("AC6-02/05 $label", ({ source, verdict }) => {
    const qa = qaScan(source).length;
    const dev = findHexColours(source).length;
    if (verdict === "clean") {
      expect({ qa, dev }).toEqual({ qa: 0, dev: 0 });
    } else if (verdict === "dev-limit") {
      expect(qa).toBe(0);
    } else {
      // "flag" must fail the check; "known-limit" is flagged today and documented as such.
      expect({ qa: qa > 0, dev: dev > 0 }).toEqual({ qa: true, dev: true });
    }
  });

  it("AC6-02 the failure names the line of the literal", () => {
    expect(findHexColours('const a = 1;\nconst b = "#FFF";\n')).toEqual([
      { line: 2, text: "#FFF" },
    ]);
  });

  it("AC6-02 a file with a literal on every line reports every line (no early exit)", () => {
    const hits = findHexColours('a = "#fff"\nb = 1\nc = "#0f766e"\n');
    expect(hits.map((hit) => hit.line)).toEqual([1, 3]);
  });
});

/** Source files under src, except the token file. Generated Prisma client is not our code. */
function scannedSources(): string[] {
  return filesUnder("src")
    .filter((path) => /\.(?:ts|tsx|css|mdx|js|mjs)$/.test(path))
    .filter((path) => !path.startsWith("src/generated/"))
    .filter((path) => path !== GLOBALS);
}

describe("AC-6: the real code base", () => {
  const files = scannedSources();

  it("AC6-04 the scan is not vacuous: it covers the components and excludes only globals.css", () => {
    expect(files.length).toBeGreaterThan(30);
    expect(files).toContain("src/components/ui/button.tsx");
    expect(files).toContain("src/components/common/logo.tsx");
    expect(files).toContain("src/app/dev/components/page.tsx");
    expect(files).not.toContain(GLOBALS);
    expect(filesUnder("src")).toContain(GLOBALS);
  });

  it("AC6-01 finds zero hex colours in src outside globals.css (QA scanner and developer's)", () => {
    const qaHits = files.flatMap((path) => qaScan(readText(path)).map((text) => `${path} ${text}`));
    const devHits = files.flatMap((path) =>
      findHexColours(readText(path)).map((hit) => `${path}:${String(hit.line)} ${hit.text}`),
    );
    expect({ qaHits, devHits }).toEqual({ qaHits: [], devHits: [] });
  });

  it("AC6-01 globals.css does contain hex (so excluding it is the only reason it is not scanned)", () => {
    expect(qaScan(readText(GLOBALS)).length).toBeGreaterThan(50);
  });

  it("AC6-01 root config files hold no hex colour (components.json included)", () => {
    for (const path of [
      "components.json",
      "postcss.config.mjs",
      "next.config.ts",
      "playwright.config.ts",
      "vitest.config.ts",
      "eslint.config.mjs",
    ])
      expect(qaScan(readText(path)), path).toEqual([]);
  });
});

describe("AC-6 / AC-3: colours that are not hex (AC6-06, recorded as a guard)", () => {
  const components = scannedSources().filter(
    (path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path) && path.startsWith("src/"),
  );

  it("AC6-06 no named or functional colour is hard-coded in src (tokens only), text-white included", () => {
    const pattern =
      /\b(?:text|bg|border|fill|stroke|ring|from|via|to|outline|shadow)-(?:white|black|transparent-white)\b|\b(?:text|bg|border|fill|stroke|ring)-(?:gray|slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/;
    const offenders = components.filter((path) => pattern.test(readText(path)));
    expect(offenders).toEqual([]);
  });

  it("AC-3 the destructive Button uses --on-error text, not white", () => {
    const source = readText("src/components/ui/button.tsx");
    expect(source).toMatch(/destructive:\s*"[^"]*text-destructive-foreground/);
    expect(source).not.toMatch(/text-white/);
  });
});
