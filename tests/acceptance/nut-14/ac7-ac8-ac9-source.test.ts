import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Logo } from "@/components/common/logo";
import { filesUnder, readJson, readText, asRecord } from "../../support/files";
import { declarationsOf, parseRules, readGlobals, type Rule } from "./css";

// NUT-14 AC-7 (focus ring, reduced motion), AC-8 (Logo) and AC-9 (gallery) at source level, plus the
// toast focus ring rules of UX 0.7.2 / QLT-01. The rendered halves are in e2e/nut-14-qa-*.spec.ts.
// Test cases AC7-01/02/05 (source), AC8-01..04, AC8-08, AC9 structure.

const css = readGlobals();
const rules = parseRules(css);

interface Outline {
  readonly width: string | undefined;
  readonly style: string | undefined;
  readonly color: string | undefined;
  readonly offset: string | undefined;
  readonly boxShadow: string | undefined;
}

function outlineOf(rule: Rule): Outline {
  const decls = new Map(declarationsOf(rule.own).map(({ name, value }) => [name, value]));
  const shorthand = (decls.get("outline") ?? "").split(" ");
  return {
    width: decls.get("outline-width") ?? shorthand.find((part) => /^\d+px$/.test(part)),
    style: decls.get("outline-style") ?? shorthand.find((part) => part === "solid"),
    color: decls.get("outline-color") ?? shorthand.find((part) => part.startsWith("var(")),
    offset: decls.get("outline-offset"),
    boxShadow: decls.get("box-shadow"),
  };
}

describe("AC-7: one global focus ring and reduced motion", () => {
  it("AC7-01 the base :focus-visible rule is a 3 px solid --brand-ink outline with 2 px offset", () => {
    const base = rules.find((rule) => rule.selector === ":focus-visible");
    expect(base).toBeDefined();
    if (base === undefined) return;
    expect(outlineOf(base)).toMatchObject({
      width: "3px",
      style: "solid",
      color: "var(--brand-ink)",
      offset: "2px",
    });
  });

  it("AC7-01b a segmented date input gets the same ring through :focus-within (WebKit never matches :focus-visible on it)", () => {
    const date = rules.find((rule) => rule.selector === 'input[type="date"]:focus-within');
    expect(date).toBeDefined();
    if (date === undefined) return;
    const base = rules.find((rule) => rule.selector === ":focus-visible");
    expect(base).toBeDefined();
    if (base === undefined) return;
    expect(outlineOf(date)).toMatchObject({
      width: "3px",
      style: "solid",
      color: "var(--brand-ink)",
      offset: "2px",
    });
    expect(outlineOf(date)).toEqual(outlineOf(base));
    expect(date.own).not.toMatch(/box-shadow/);
  });

  it("AC7-02 the ring is an outline, never a box-shadow, and nothing removes it globally", () => {
    const stripped = rules.filter((rule) => /outline:\s*(?:none|0)\b/.test(rule.own));
    // Only Sonner-scoped replacement rules may talk about outline: none (they restore a ring instead).
    expect(stripped.filter((rule) => !/data-sonner/.test(rule.selector))).toEqual([]);
    const base = rules.find((rule) => rule.selector === ":focus-visible");
    expect(base?.own).not.toMatch(/box-shadow/);
  });

  it("AC7-05 under prefers-reduced-motion every animation, transition and smooth scroll is off", () => {
    const block = rules.find(
      (rule) =>
        rule.parents.includes("@media (prefers-reduced-motion: reduce)") &&
        rule.selector.includes("*"),
    );
    const own = block?.own.replaceAll(/\s+/g, "") ?? "";
    expect(own).toContain("animation:none!important");
    expect(own).toContain("transition:none!important");
    expect(own).toContain("scroll-behavior:auto!important");
  });
});

describe("UX 0.7.2 'Toast focus ring' (QLT-01, QLT-11): source rules", () => {
  /** Rules that are not inside @layer (Sonner's CSS is unlayered, so a layered rule always loses). */
  const unlayered = rules.filter(
    (rule) => !rule.parents.some((parent) => parent.startsWith("@layer")),
  );
  const focusRules = unlayered.filter(
    (rule) => /data-sonner/.test(rule.selector) && /:focus-visible/.test(rule.selector),
  );

  function ringFor(kind: "toast" | "button"): Outline[] {
    return focusRules.flatMap((rule) =>
      rule.selector
        .split(",")
        .map((part) => part.trim())
        .filter((part) => part.endsWith(":focus-visible"))
        .filter((part) => {
          const onButton = /\[data-(?:button|close-button)\]/.test(part);
          return kind === "button" ? onButton : !onButton && part.includes("[data-sonner-toast]");
        })
        .map(() => outlineOf(rule)),
    );
  }

  it("A1 an unlayered rule restores a focus ring on the toast itself in --brand-ink", () => {
    const rings = ringFor("toast");
    expect(rings.length).toBeGreaterThan(0);
    for (const ring of rings)
      expect(ring).toMatchObject({
        width: "3px",
        style: "solid",
        color: "var(--brand-ink)",
        offset: "2px",
        // UX 0.7.2 removes Sonner's focus shadow (a 2 px grey ring); the toast keeps its resting
        // elevation, so the focused toast has the one shadow token and no other layer.
        boxShadow: "var(--shadow)",
      });
  });

  it("A1 an unlayered rule restores a focus ring on the action and close button in --bg", () => {
    const rings = ringFor("button");
    expect(rings.length).toBeGreaterThan(0);
    for (const ring of rings)
      expect(ring).toMatchObject({
        width: "3px",
        style: "solid",
        color: "var(--bg)",
        offset: "2px",
        boxShadow: "none",
      });
  });

  it("A1 the action and the close button each have a rule (both selectors appear)", () => {
    const selectors = focusRules.map((rule) => rule.selector).join(" ");
    expect(selectors).toContain("[data-button]");
    expect(selectors).toContain("[data-close-button]");
  });

  it("A2 an unlayered toast rule sets surface, text and radius from tokens (never a literal colour)", () => {
    const toastRules = unlayered.filter(
      (rule) => /data-sonner/.test(rule.selector) && !/:focus-visible/.test(rule.selector),
    );
    expect(toastRules.length).toBeGreaterThan(0);
    const body = toastRules.map((rule) => rule.own).join(";");
    expect(body).toMatch(/var\(--text\)/);
    expect(body).toMatch(/var\(--bg\)/);
    expect(body).toMatch(/var\(--radius\)/);
    expect(body).toMatch(/var\(--font\)/);
    expect(body).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
  });

  it("A2 the toast action looks like ghost: --bg text, underline, transparent, no filled background", () => {
    const own = unlayered
      .filter(
        (rule) =>
          /data-sonner/.test(rule.selector) &&
          /\[data-button\]/.test(rule.selector) &&
          !/:focus-visible|:hover/.test(rule.selector),
      )
      .map((rule) => rule.own)
      .join(";")
      .replaceAll(/\s+/g, "");
    expect(own).toMatch(/color:var\(--bg\)/);
    expect(own).toMatch(/text-decoration(?:-line)?:underline/);
    expect(own).toMatch(/background(?:-color)?:transparent/);
  });
});

describe("AC-8: Logo", () => {
  const source = readText("src/components/common/logo.tsx");

  it("AC8-01 the brand name comes from en.json (App.name) and reaches the Logo as a prop", () => {
    const messages = readJson("src/messages/en.json");
    expect(asRecord(messages["App"])["name"]).toBe("Nutrelia");
    expect(source).toMatch(/\{name\}/);
    expect(source).not.toMatch(/>\s*Nutrelia\s*</);
  });

  it("AC8-01 'Nutrelia' is exposed exactly once in the markup", () => {
    const html = renderToStaticMarkup(createElement(Logo, { name: "Nutrelia" }));
    expect(html.match(/Nutrelia/g)).toHaveLength(1);
  });

  it("AC8-02 the mark is decorative: aria-hidden svg, not focusable, no title element, icon hidden too", () => {
    const html = renderToStaticMarkup(createElement(Logo, { name: "Nutrelia" }));
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"[^>]*focusable="false"/);
    expect(html).not.toMatch(/<title|tabindex|<a |<button/i);
    expect([...html.matchAll(/<svg\b/g)]).toHaveLength(2);
    expect([...html.matchAll(/<svg[^>]*aria-hidden="true"/g)]).toHaveLength(2);
  });

  it("AC8-03 the gradient stops are --logo-a then --logo-b, the glyph is --logo-ink, no inline style", () => {
    const html = renderToStaticMarkup(createElement(Logo, { name: "Nutrelia" }));
    const stops = [...html.matchAll(/<stop[^>]*class="([^"]*)"/g)].map((match) => match[1]);
    expect(stops).toEqual(["[stop-color:var(--logo-a)]", "[stop-color:var(--logo-b)]"]);
    expect(html).toContain("text-logo-ink");
    expect(html).not.toContain("style=");
    expect(source).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it("AC8-05 two Logos on one page keep separate gradient definitions", () => {
    const html = renderToStaticMarkup(
      createElement(
        Fragment,
        null,
        createElement(Logo, { name: "Nutrelia" }),
        createElement(Logo, { name: "Nutrelia" }),
      ),
    );
    const ids = [...html.matchAll(/<linearGradient id="([^"]+)"/g)].map((match) => match[1]);
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) expect(html).toContain(`url(#${id ?? ""})`);
  });

  it("AC8-08 the Logo needs no provider and no server code (PRF-07)", () => {
    expect(source).not.toMatch(
      /from\s+["']@\/server|next-intl|useTranslations|NextIntlClientProvider/,
    );
    expect(source).not.toMatch(/^"use client"/m);
  });

  it("AC8-04 the logo gradient tokens and any gradient appear nowhere in src except logo.tsx and globals.css", () => {
    const offenders = filesUnder("src")
      .filter((path) => /\.(?:tsx?|css|mdx)$/.test(path) && !/\.test\.tsx?$/.test(path))
      .filter((path) => path !== "src/components/common/logo.tsx" && path !== "src/app/globals.css")
      .filter((path) => /--logo-[ab]|gradient|bg-linear|bg-radial|bg-conic/i.test(readText(path)));
    expect(offenders).toEqual([]);
  });

  it("AC8-04 globals.css uses the logo gradient tokens only in the :root, .dark and @theme definitions", () => {
    const outside = rules
      .filter((rule) => !/^(?::root|\.dark|@theme inline)$/.test(rule.selector))
      .filter((rule) => /--logo-[ab]|gradient/.test(rule.own));
    expect(outside).toEqual([]);
  });
});

describe("AC-9: the gallery page", () => {
  const page = readText("src/app/dev/components/page.tsx");
  const gallery = filesUnder("src/components/dev").filter(
    (path) => /\.tsx?$/.test(path) && !/\.test\./.test(path),
  );

  /** Module specifiers imported by a source file. */
  function importsOf(source: string): string[] {
    return [
      ...source.matchAll(
        /^\s*import\s[^;]*?from\s+["']([^"']+)["']|^\s*import\s+["']([^"']+)["']/gm,
      ),
    ].map((match) => match[1] ?? match[2] ?? "");
  }

  // NUT-153 AC-9 moved the allow-list to the config module that the proxy reads too.
  const rules = readText("src/server/config/dev-pages-config.ts");

  it("AC-9 the page is gated by getEnv().APP_ENV to local, ci and preview and answers notFound otherwise", () => {
    expect(page).toMatch(/isDevPageEnv\(getEnv\(\)\.APP_ENV\)/);
    expect(page).toMatch(/notFound\(\)/);
    expect(rules).toContain('new Set<AppEnv>(["local", "ci", "preview"])');
    expect(page).not.toMatch(/"production"/);
  });

  it("AC-9 B4 the allow-list is typed from APP_ENVS, so a typo in an environment name fails the type check", () => {
    expect(rules).toContain('import type { AppEnv } from "./env-schema.ts";');
    expect(readText("src/server/config/env-schema.ts")).toMatch(
      /export type AppEnv = \(typeof APP_ENVS\)\[number\];/,
    );
  });

  it("AC-9 B5 the gallery parts import only ui, common, lib, packages and their own siblings", () => {
    expect(gallery.length).toBeGreaterThanOrEqual(2);
    const siblings = new Set(
      gallery.map((part) => `./${(part.split("/").pop() ?? "").replace(/\.tsx?$/, "")}`),
    );
    const bad = gallery.flatMap((path) =>
      importsOf(readText(path))
        .filter((specifier) => specifier.startsWith("@/") || specifier.startsWith("."))
        .filter((specifier) => !/^@\/(?:components\/(?:ui|common)|lib)(?:\/|$)/.test(specifier))
        // A sibling is `./name` and must be a file of the gallery itself (src/components/dev).
        .filter((specifier) => !siblings.has(specifier))
        .map((specifier) => `${path} imports ${specifier}`),
    );
    expect(bad).toEqual([]);
  });

  it("AC-9 the page imports only ui, common, the dev parts, lib and the env reader", () => {
    const bad = importsOf(page)
      .filter((specifier) => specifier.startsWith("@/") || specifier.startsWith("."))
      .filter(
        (specifier) =>
          !/^@\/(?:components\/(?:ui|common|dev)|lib|server\/config\/env(?:-schema)?)(?:\/|$)/.test(
            specifier,
          ),
      );
    expect(bad).toEqual([]);
  });

  it("AC-9 nothing outside src/app/dev imports the dev parts or links to /dev/components", () => {
    // Not links: the rule that answers 404 for the closed gallery (NUT-153 AC-9) and its two unit
    // tests name the path. Listed one by one, so any other file is still scanned.
    const namesThePath = new Set([
      "src/proxy.test.ts",
      "src/server/security/closed-pages.test.ts",
      "src/server/security/closed-pages.ts",
    ]);
    const offenders = filesUnder("src")
      .filter(
        (path) =>
          /\.tsx?$/.test(path) &&
          !namesThePath.has(path) &&
          !path.startsWith("src/app/dev/") &&
          !path.startsWith("src/components/dev/"),
      )
      .filter((path) => /components\/dev\/|\/dev\/components/.test(readText(path)));
    expect(offenders).toEqual([]);
  });

  it("AC-9 every gallery string comes from en.json (Gallery namespace) and the page has no hex", () => {
    const messages = asRecord(readJson("src/messages/en.json")["Gallery"]);
    expect(Object.keys(messages).length).toBeGreaterThanOrEqual(8);
    expect(page).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});
