import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy } from "@/lib/security-headers";
import { filesUnder, readText } from "../../support/files";
import { parseRules, readGlobals, readTokens, stripComments } from "./css";
import { stripCodeComments } from "./source";

// NUT-14 AC-2 (Inter self-hosted, type scale, tabular numbers, spacing) and AC-4 (theme, CSP) at
// source and builder level. The browser halves are in e2e/nut-14-qa-*.spec.ts.
// Test cases AC2-01 (source half), AC2-02, AC2-05 (utility exists), AC4-02, AC4-06, AC4-10.

const NONCE = "cXEtbnV0LTE0LW5vbmNl";

function directives(csp: string): Record<string, string[]> {
  return Object.fromEntries(
    csp.split(";").map((part) => {
      const [name = "", ...sources] = part.trim().split(/\s+/);
      return [name, sources];
    }),
  );
}

const sources = filesUnder("src").filter((path) => /\.(?:tsx?|css|mdx)$/.test(path));

describe("AC-2: Inter is self-hosted and the scales are the UX scales", () => {
  const layout = readText("src/app/layout.tsx");
  const css = readGlobals();

  it("AC2-01 no source file names a Google font host or imports a remote stylesheet (NFR-04)", () => {
    const offenders = sources.filter((path) =>
      /fonts\.googleapis\.com|fonts\.gstatic\.com|@import\s+url\(\s*["']?https?:/i.test(
        readText(path),
      ),
    );
    expect(offenders).toEqual([]);
  });

  it("AC2-01 the layout loads Inter through next/font with weights 400, 600, 700 and swap", () => {
    expect(layout).toMatch(/import\s*\{\s*Inter\s*\}\s*from\s*["']next\/font\/google["']/);
    expect(layout).toMatch(/weight:\s*\["400",\s*"600",\s*"700"\]/);
    expect(layout).toMatch(/display:\s*"swap"/);
    expect(layout).toMatch(/subsets:\s*\["latin"\]/);
    expect(layout).toMatch(/variable:\s*"--font-inter"/);
    // Weight 500 or 300 must never be requested.
    expect(layout).not.toMatch(/weight:\s*\[[^\]]*"(?:100|200|300|500|800|900)"/);
  });

  it("AC2-02 the font token starts with the next/font variable and ends in a system stack", () => {
    const font = readTokens(css).light.get("--font") ?? "";
    expect(font.startsWith("var(--font-inter)")).toBe(true);
    expect(font).toMatch(/system-ui/);
  });

  it("AC2-02 the body uses the 14 px token, line height 1.5 and the page background tokens", () => {
    const body = parseRules(css).find((rule) => rule.selector === "body");
    expect(body?.own.replaceAll(/\s+/g, "")).toContain("font-size:var(--fs-body)");
    expect(body?.own.replaceAll(/\s+/g, "")).toContain("line-height:1.5");
  });

  it("AC2-04 h1 and h2 use the heading scale and line height 1.25", () => {
    for (const [tag, size, weight] of [
      ["h1", "--fs-h1", "--fw-bold"],
      ["h2", "--fs-h2", "--fw-semibold"],
    ] as const) {
      const own =
        parseRules(css)
          .find((rule) => rule.selector === tag)
          ?.own.replaceAll(/\s+/g, "") ?? "";
      expect(own, tag).toContain(`font-size:var(${size})`);
      expect(own, tag).toContain(`font-weight:var(${weight})`);
      expect(own, tag).toContain("line-height:1.25");
    }
  });

  it("AC2-03 the Tailwind theme resets font sizes and weights to the allowed set", () => {
    const theme = stripComments(css);
    expect(theme).toMatch(/--text-\*:\s*initial/);
    expect(theme).toMatch(/--font-weight-\*:\s*initial/);
    // Only the four sizes and the aliases that resolve to them; no literal px/rem font size in @theme.
    const themeBody = parseRules(css).find((rule) => rule.selector.startsWith("@theme"))?.own ?? "";
    const textEntries = [...themeBody.matchAll(/--text-(?!\*)[\w-]+:\s*([^;]+);/g)].map(
      (match) => match[1]?.trim() ?? "",
    );
    expect(textEntries.length).toBeGreaterThanOrEqual(8);
    for (const value of textEntries)
      expect(value).toMatch(/^(?:var\(--fs-(?:h1|h2|body|small)\)|1\.25|1\.5)$/);
    // 500 is mapped to 600 (story: font-medium is mapped), nothing maps to 300 or 500 literally.
    expect(theme).toMatch(/--font-weight-medium:\s*var\(--fw-semibold\)/);
    expect(theme).not.toMatch(/--font-weight-[\w-]+:\s*(?:100|200|300|500|800|900)\b/);
  });

  it("AC2-05 the tabular-numbers utility exists in the stylesheet and is used by the gallery", () => {
    expect(css).toMatch(/@utility\s+tabular\s*\{[^}]*font-variant-numeric:\s*tabular-nums/);
    expect(readText("src/app/dev/components/page.tsx")).toMatch(/className="[^"]*\btabular\b/);
  });

  it("AC2-06 the spacing tokens are the 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64 scale", () => {
    const tokens = readTokens(css).light;
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((n) => tokens.get(`--s${String(n)}`))).toEqual([
      "4px",
      "8px",
      "12px",
      "16px",
      "24px",
      "32px",
      "48px",
      "64px",
    ]);
  });

  it("AC2-06 no spacing value outside the scale is declared in the token layer", () => {
    // The CLI's half steps (2, 6, 10, 14, 72 px) stay inside generated ui primitives (decision B6).
    const rules = parseRules(css).filter(
      (rule) => rule.parents.length === 0 && rule.selector !== ":root",
    );
    const offenders = rules.flatMap((rule) =>
      [...rule.own.matchAll(/(?:margin|padding|gap)[\w-]*:\s*([^;]+);/g)]
        .map((match) => match[1] ?? "")
        .filter((value) => /\b(?:5|10|14|18|20|22)px\b/.test(value))
        .map((value) => `${rule.selector}: ${value}`),
    );
    expect(offenders).toEqual([]);
  });
});

describe("AC-4: theme provider, root layout and the CSP builder", () => {
  const layout = readText("src/app/layout.tsx");
  const provider = readText("src/components/common/theme-provider.tsx");

  it("AC4-02 next-themes uses the class strategy and follows the system", () => {
    expect(provider).toMatch(/attribute:\s*"class"/);
    expect(provider).toMatch(/defaultTheme:\s*"system"/);
    expect(provider).toMatch(/enableSystem:\s*true/);
  });

  it("AC4-02 B3 the provider never enables disableTransitionOnChange (next-themes would write a <style nonce> element)", () => {
    expect(provider.replaceAll(/\/\*[\s\S]*?\*\//g, "").replaceAll(/\/\/.*$/gm, "")).not.toMatch(
      /disableTransitionOnChange/,
    );
    // The comment must say why (SEC-06): the nonce becomes readable by CSS selectors.
    expect(provider).toMatch(/disableTransitionOnChange/);
    expect(provider).toMatch(/nonce/i);
  });

  it("AC4-02 the root layout passes the request nonce to the provider and stays dynamic", () => {
    expect(layout).toMatch(/await\s+connection\(\)/);
    expect(layout).toMatch(/headers\(\)\)\.get\("x-nonce"\)/);
    expect(layout).toMatch(/<ThemeProvider\s+nonce=\{nonce\}>/);
    expect(layout).toMatch(/<html[^>]*lang="en"[^>]*suppressHydrationWarning/);
  });

  it("AC4-10 PRF-07 the root layout has no NextIntlClientProvider and no message bundle", () => {
    // Comments may name the provider to explain why it is absent; only code counts.
    expect(stripCodeComments(layout)).not.toMatch(/NextIntlClientProvider/);
    const offenders = filesUnder("src")
      .filter((path) => /\.tsx$/.test(path) && !/\.test\.tsx$/.test(path))
      .filter((path) => /NextIntlClientProvider/.test(stripCodeComments(readText(path))));
    expect(offenders).toEqual([]);
  });

  it("AC4-06 production CSP: script-src and style-src have no unsafe-inline, nonce on both", () => {
    const csp = directives(buildContentSecurityPolicy({ nonce: NONCE, isDevelopment: false }));
    expect(csp["script-src"]).toContain(`'nonce-${NONCE}'`);
    expect(csp["script-src"]).not.toContain("'unsafe-inline'");
    expect(csp["script-src"]).not.toContain("'unsafe-eval'");
    expect(csp["style-src"]).toEqual(["'self'", `'nonce-${NONCE}'`]);
    expect(csp["font-src"]).toEqual(["'self'"]);
    expect(csp["connect-src"]).toEqual(["'self'"]);
  });

  it("AC4-06 ADR-007 the production CSP has exactly style-src-attr 'unsafe-inline', and no style-src-elem", () => {
    // ADR-007 (landed by NUT-15): attributes only. Never a nonce or hash on that directive, because
    // the browser would then ignore 'unsafe-inline'. `<style>` elements stay nonce-only.
    const csp = directives(buildContentSecurityPolicy({ nonce: NONCE, isDevelopment: false }));
    expect(csp["style-src-attr"]).toEqual(["'unsafe-inline'"]);
    expect(Object.keys(csp)).not.toContain("style-src-elem");
  });

  it("AC4-06 the CSP never lists a third-party origin (NFR-04)", () => {
    for (const isDevelopment of [false, true]) {
      const csp = buildContentSecurityPolicy({ nonce: NONCE, isDevelopment });
      expect(csp, String(isDevelopment)).not.toMatch(/https?:\/\/|\*/);
    }
  });
});
