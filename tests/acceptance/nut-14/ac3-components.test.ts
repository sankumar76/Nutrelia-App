import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { asRecord, filesUnder, readJson, readText } from "../../support/files";

// NUT-14 AC-3 (base components, Button rules, CLI provenance) and the round-1 rulings of
// architecture v1.0.5 section 10 "UI conventions": configured `cn`, `field` instead of `form`,
// toast import rule, 5 s toast duration. Test cases AC3-01 .. AC3-05, AC3-11, AC3-13, AC3-14
// (source half), AC3-16, X-02.

const UI = "src/components/ui";
const uiSources = filesUnder(UI).filter(
  (path) => /\.tsx$/.test(path) && !/\.test\.tsx$/.test(path),
);

/** Source without comments, so prose in a comment never decides a test. */
function code(path: string): string {
  return readText(path)
    .replaceAll(/\/\*[\s\S]*?\*\//g, "")
    .replaceAll(/(^|[^:])\/\/.*$/gm, "$1");
}

/** Keys of the object literal that starts right after `opening` (brace matched, top level only). */
function keysAfter(source: string, opening: string): string[] {
  const start = source.indexOf(opening);
  if (start === -1) return [];
  const keys: string[] = [];
  let depth = 0;
  let token = "";
  for (const char of source.slice(start + opening.length)) {
    if (char === "{") depth += 1;
    if (char === "}") {
      if (depth === 0) break;
      depth -= 1;
    }
    if (depth === 0) {
      token += char;
      if (char === ",") token = "";
      const key = /^\s*([A-Za-z_]\w*)\s*:\s*$/.exec(token)?.[1];
      if (key !== undefined) {
        keys.push(key);
        token = "";
      }
    }
  }
  return keys;
}

describe("AC-3: components.json and file set", () => {
  const config = readJson("components.json");
  const tailwind = asRecord(config["tailwind"]);
  const aliases = asRecord(config["aliases"]);

  it("AC3-01 components.json has the ADR-005 values (baseColor neutral per the v1.0.5 amendment)", () => {
    expect(config["rsc"]).toBe(true);
    expect(config["tsx"]).toBe(true);
    expect(config["iconLibrary"]).toBe("lucide");
    expect(tailwind["css"]).toBe("src/app/globals.css");
    expect(tailwind["cssVariables"]).toBe(true);
    expect(tailwind["baseColor"]).toBe("neutral");
    expect(aliases).toMatchObject({
      components: "@/components",
      ui: "@/components/ui",
      lib: "@/lib",
      hooks: "@/hooks",
      utils: "@/lib/utils",
    });
  });

  it("AC3-02 the ten components exist as files with named exports only", () => {
    // `form` is replaced by `field` (+ `separator`, its dependency): architecture v1.0.5 section 10 rule 1.
    const expected = [
      "button",
      "input",
      "label",
      "checkbox",
      "card",
      "alert",
      "field",
      "separator",
      "skeleton",
      "sonner",
      "tooltip",
    ];
    const present = new Set(
      uiSources.map((path) => path.replace(`${UI}/`, "").replace(".tsx", "")),
    );
    expect([...present].filter((name) => !expected.includes(name))).toEqual([]);
    expect(expected.filter((name) => !present.has(name))).toEqual([]);
    for (const path of uiSources) {
      const source = readText(path);
      expect(source, path).not.toMatch(/export\s+default/);
      expect(source, path).toMatch(/export\s*\{[^}]+\}|export\s+(?:const|function)/);
    }
  });

  it("AC3-02 field exports the form parts the architecture names", () => {
    const source = readText(`${UI}/field.tsx`);
    for (const name of ["Field", "FieldLabel", "FieldDescription", "FieldError"])
      expect(source, name).toMatch(new RegExp(`export\\s*\\{[^}]*\\b${name}\\b`));
  });

  it("AC3-17 components under ui are linted: the global ignore list does not name them", () => {
    const ignores =
      /globalIgnores\(\[([\s\S]*?)\]\)/.exec(readText("eslint.config.mjs"))?.[1] ?? "";
    expect(ignores).toContain("node_modules");
    expect(ignores).not.toMatch(/components/);
  });
});

describe("AC-3 / A3: one configured cn (architecture v1.0.5 section 10 UI rule 2)", () => {
  it("A3 every ui component imports cn from @/lib/utils, never from the package", () => {
    const wrong = uiSources.filter((path) => {
      const source = readText(path);
      return /from\s+["']cn(?:\/config)?["']/.test(source);
    });
    expect(wrong).toEqual([]);
    const users = uiSources.filter((path) => /\bcn\(/.test(readText(path)));
    expect(users.length).toBeGreaterThanOrEqual(8);
    for (const path of users) expect(readText(path), path).toContain('from "@/lib/utils"');
  });

  it("A3 only src/lib/utils.ts imports the cn package (components and app code never do)", () => {
    const offenders = filesUnder("src")
      .filter((path) => /\.tsx?$/.test(path))
      .filter((path) => path !== "src/lib/utils.ts" && path !== "src/lib/utils.test.ts")
      .filter((path) => /from\s+["']cn(?:\/config)?["']/.test(readText(path)));
    expect(offenders).toEqual([]);
  });

  it("A3 utils.ts builds cn with createCn from cn/config and says why the file exists", () => {
    const source = readText("src/lib/utils.ts");
    expect(source).toMatch(/from\s+["']cn\/config["']/);
    expect(source).toMatch(/createCn\(/);
    expect(source).toMatch(/components\.json/);
    for (const name of ["h1", "h2", "body", "small", "elevated"])
      expect(source, name).toContain(name);
  });

  it("A3 a custom type size never removes a text colour, and a later size wins", () => {
    expect(cn("text-foreground", "text-h2")).toBe("text-foreground text-h2");
    expect(cn("text-h2", "text-foreground")).toBe("text-h2 text-foreground");
    expect(cn("text-sm", "text-small")).toBe("text-small");
    expect(cn("text-h1", "text-h2")).toBe("text-h2");
    expect(cn("text-body", "text-muted-foreground", "text-small")).toBe(
      "text-muted-foreground text-small",
    );
  });

  it("A3 the custom shadow step is a shadow group member and does not touch colours", () => {
    expect(cn("shadow-elevated", "text-foreground")).toBe("shadow-elevated text-foreground");
    expect(cn("shadow-sm", "shadow-elevated")).toBe("shadow-elevated");
    expect(cn("shadow-elevated", "shadow-sm")).toBe("shadow-sm");
  });

  it("A3 ordinary merging still works (later colour wins, falsy values dropped)", () => {
    expect(cn("bg-primary", "bg-destructive")).toBe("bg-destructive");
    expect(cn("p-2", false, undefined, null, "p-4")).toBe("p-4");
    expect(cn(["a", { b: true, c: false }])).toBe("a b");
  });
});

describe("AC-3: Button rules", () => {
  const source = code(`${UI}/button.tsx`);

  it("AC3-04 the cva config declares exactly default, outline, ghost, destructive", () => {
    expect(keysAfter(source, "variants: {")).toEqual(["variant"]);
    expect(keysAfter(source, "variant: {")).toEqual(["default", "outline", "ghost", "destructive"]);
  });

  it("AC3-04 secondary and link are gone from the CLI output", () => {
    expect(source).not.toMatch(/\bsecondary\b|\blink\b/);
  });

  it("AC3-05 there is one size (no size variant yet; `icon` is added by the story that needs it)", () => {
    expect(keysAfter(source, "variants: {")).not.toContain("size");
    expect(source).not.toMatch(/size:\s*\{|\bsm:|\blg:/);
  });

  it("AC3-06 the height comes from --tap as a minimum, not a fixed height class", () => {
    for (const variant of ["default", "outline", "ghost", "destructive"] as const) {
      const classes = buttonVariants({ variant });
      expect(classes, variant).toContain("min-h-(--tap)");
      expect(classes, variant).not.toMatch(/(?:^|\s)h-\d/);
    }
  });

  it("AC3-07 default is a solid brand fill with --brand-hover on hover, no gradient on any variant", () => {
    const classes = buttonVariants({ variant: "default" });
    expect(classes).toContain("bg-primary");
    expect(classes).toContain("text-primary-foreground");
    expect(classes).toContain("hover:bg-brand-hover");
    for (const variant of ["default", "outline", "ghost", "destructive"] as const)
      expect(buttonVariants({ variant })).not.toMatch(/gradient|bg-linear|bg-radial/);
  });

  it("AC3-07 outline uses the field border and brand-ink text; ghost has no border colour of its own", () => {
    const outline = buttonVariants({ variant: "outline" });
    expect(outline).toContain("border-input");
    expect(outline).toContain("text-brand-ink");
    expect(buttonVariants({ variant: "ghost" })).not.toContain("border-input");
  });

  it("AC3-07 disabled is 50% opacity and not clickable", () => {
    const classes = buttonVariants({ variant: "default" });
    expect(classes).toContain("disabled:opacity-50");
    expect(classes).toContain("disabled:pointer-events-none");
  });

  it("AC3-07 the markup carries the variant marker and a real button element", () => {
    const html = renderToStaticMarkup(createElement(Button, { variant: "destructive" }, "x"));
    expect(html).toMatch(/^<button[^>]*data-variant="destructive"/);
  });
});

describe("AC-3 / AC-7: no per-component focus styling or extra shadows in the CLI output", () => {
  it("AC7-02 no ring utilities or outline-none: the one global outline is the only focus indicator", () => {
    // DEF-004 (Sev-4, open): FieldLabel carries a second, 50 % alpha focus ring (`ring-3
    // ring-ring/50` plus `border-ring`) that shows only when the label wraps a whole field (the
    // selectable-card pattern). It is not reachable on the gallery. The three exact classes are the
    // only allowance, in this one file; any other ring utility, or any other file, still fails.
    const DEF_004 = [
      "has-[>[data-slot=field]]:has-[:focus-visible]:border-ring",
      "has-[>[data-slot=field]]:has-[:focus-visible]:ring-ring/50",
      "has-[>[data-slot=field]]:has-[:focus-visible]:ring-3",
    ];
    const withoutAllowance = (path: string): string =>
      path === `${UI}/field.tsx`
        ? DEF_004.reduce((text, classes) => text.replaceAll(classes, ""), readText(path))
        : readText(path);
    const offenders = uiSources.filter((path) =>
      /focus-visible:ring|focus:ring|\bring-\[|ring-ring|focus-visible:outline|outline-none|focus:outline|focus-visible:border-ring/.test(
        withoutAllowance(path),
      ),
    );
    expect(offenders).toEqual([]);
  });

  // Green while DEF-004 exists, red the day it is fixed: then make this a plain `it`, delete the
  // allowance above and the DEF_004 list.
  it.fails("AC7-02 DEF-004 no ring utility anywhere in the CLI output, field.tsx included", () => {
    const offenders = uiSources.filter((path) =>
      /focus-visible:ring|focus:ring|\bring-\[|ring-ring|focus-visible:outline|outline-none|focus:outline|focus-visible:border-ring/.test(
        readText(path),
      ),
    );
    expect(offenders).toEqual([]);
  });

  it("AC1-09 no shadcn shadow steps (one shadow, from the token) in components", () => {
    const offenders = uiSources.filter((path) =>
      /(?:^|[\s"'`])(?:shadow-(?:xs|sm|md|lg|xl|2xl)|drop-shadow)/.test(readText(path)),
    );
    expect(offenders).toEqual([]);
  });

  it("AC2-03 only the three allowed weights are used: no font-light, font-thin, font-extrabold, font-black", () => {
    const offenders = uiSources.filter((path) =>
      /\bfont-(?:thin|extralight|light|extrabold|black)\b/.test(readText(path)),
    );
    expect(offenders).toEqual([]);
  });
});

describe("AC-3: static markup of the base components", () => {
  it("AC3-09 Label forwards htmlFor and Input is a real input with a data slot", () => {
    const html = renderToStaticMarkup(
      createElement(
        Fragment,
        null,
        createElement(Label, { htmlFor: "qa-field" }, "Name"),
        createElement(Input, { id: "qa-field" }),
      ),
    );
    expect(html).toMatch(/<label[^>]*for="qa-field"/);
    expect(html).toMatch(/<input[^>]*id="qa-field"/);
    expect(html).toContain('data-slot="input"');
  });

  it("AC3-08 Input marks an invalid state through aria-invalid and styles it from --destructive", () => {
    const html = renderToStaticMarkup(createElement(Input, { "aria-invalid": true }));
    expect(html).toContain('aria-invalid="true"');
    expect(readText(`${UI}/input.tsx`)).toContain("aria-invalid:border-destructive");
  });

  it("AC3-11 Alert exposes role alert and both variants render a title and description", () => {
    for (const variant of ["default", "destructive"] as const) {
      const html = renderToStaticMarkup(
        createElement(
          Alert,
          { variant },
          createElement(AlertTitle, null, "Title"),
          createElement(AlertDescription, null, "Body"),
        ),
      );
      expect(html, variant).toMatch(/role="alert"/);
      expect(html, variant).toContain("Title");
      expect(html, variant).toContain("Body");
    }
  });

  it("AC3-11 Card renders header, title and content parts with data slots", () => {
    const html = renderToStaticMarkup(
      createElement(
        Card,
        null,
        createElement(CardHeader, null, createElement(CardTitle, null, "T")),
        createElement(CardContent, null, "C"),
      ),
    );
    for (const slot of ["card", "card-header", "card-title", "card-content"])
      expect(html, slot).toContain(`data-slot="${slot}"`);
  });

  it("AC3-11 Card spacing is the UX 16 px padding and 12 px gap", () => {
    const source = readText(`${UI}/card.tsx`);
    expect(source).toContain("gap-3");
    expect(source).toMatch(/\[--card-spacing:--spacing\(4\)\]/);
  });

  it("AC3-13 Skeleton is an empty block from a surface token with a CSS animation", () => {
    const html = renderToStaticMarkup(createElement(Skeleton, { className: "h-6" }));
    expect(html).toMatch(/^<div[^>]*data-slot="skeleton"[^>]*><\/div>$/);
    expect(html).toContain("bg-muted");
    expect(html).toContain("animate-pulse");
  });

  it("AC3-10 Checkbox is a button with role checkbox and its hidden form input is hidden from assistive technology", () => {
    const html = renderToStaticMarkup(createElement(Checkbox, { id: "qa-box" }));
    expect(html).toMatch(/<button[^>]*role="checkbox"[^>]*aria-checked="false"/);
    const hidden = /<input[^>]*type="checkbox"[^>]*>/.exec(html)?.[0];
    // Radix renders the bubble input during SSR (ADR-007 context); it must never be reachable.
    if (hidden !== undefined) {
      expect(hidden).toContain('aria-hidden="true"');
      expect(hidden).toContain('tabindex="-1"');
    }
  });

  it("AC3-10 the Checkbox draws its mark from a plain icon (no Radix Indicator, which sets an inline style)", () => {
    // The file comment explains the removal and names the Indicator; only code counts.
    expect(code(`${UI}/checkbox.tsx`)).not.toMatch(/Indicator/);
    expect(code(`${UI}/checkbox.tsx`)).toMatch(/CheckIcon/);
  });
});

describe("AC-3: Sonner toast (source half of AC3-14)", () => {
  const source = readText(`${UI}/sonner.tsx`);

  it("AC3-14 B10 the 5 s duration is a named, exported constant used by the Toaster", () => {
    expect(source).toMatch(
      /export\s+const\s+TOAST_DURATION_MS\s*=\s*5000\s*;|const\s+TOAST_DURATION_MS\s*=\s*5000\s*;/,
    );
    expect(source).toMatch(
      /export\s*\{[^}]*\bTOAST_DURATION_MS\b[^}]*\}|export\s+const\s+TOAST_DURATION_MS/,
    );
    expect(source).toMatch(/duration=\{TOAST_DURATION_MS\}/);
  });

  it("AC3-14 the nonce bridge brackets the sonner import in this order: begin, sonner, end", () => {
    // Position in the code, not in the comment that also quotes the module name.
    const body = code(`${UI}/sonner.tsx`);
    const begin = body.indexOf('"@/components/common/style-nonce/begin"');
    const sonner = body.indexOf('from "sonner"');
    const end = body.indexOf('"@/components/common/style-nonce/end"');
    expect(begin).toBeGreaterThan(-1);
    expect(sonner).toBeGreaterThan(begin);
    expect(end).toBeGreaterThan(sonner);
  });

  it("AC3-14 no module outside ui/sonner.tsx imports from sonner; toast comes from @/components/ui/sonner", () => {
    const offenders = filesUnder("src")
      .filter((path) => /\.tsx?$/.test(path) && path !== `${UI}/sonner.tsx`)
      .filter((path) => /from\s+["']sonner["']|import\(["']sonner["']\)/.test(readText(path)));
    expect(offenders).toEqual([]);
  });

  it("AC3-14 one Toaster, mounted in the root layout and nowhere else", () => {
    const mounts = filesUnder("src")
      .filter((path) => /\.tsx$/.test(path) && !/\.test\.tsx$/.test(path))
      .filter((path) => /<Toaster\b/.test(readText(path)));
    expect(mounts).toEqual(["src/app/layout.tsx"]);
  });

  it("AC3-14 the toast does not set an inline style attribute (nonce-only CSP)", () => {
    expect(source).not.toMatch(/\bstyle=\{/);
  });
});

describe("AC-3: dependencies (AC3-16)", () => {
  const pkg = readJson("package.json");
  const dependencies = asRecord(pkg["dependencies"]);
  const devDependencies = asRecord(pkg["devDependencies"]);

  it("AC3-16 every dependency is exact-pinned (no range)", () => {
    const ranged = Object.entries({ ...dependencies, ...devDependencies })
      .filter(([, version]) => typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version))
      .map(([name, version]) => `${name}@${String(version)}`);
    expect(ranged).toEqual([]);
  });

  it("AC3-16 the approved UI packages are present and the replaced ones are not (architecture section 11 v1.0.5)", () => {
    for (const name of [
      "cn",
      "class-variance-authority",
      "radix-ui",
      "lucide-react",
      "next-themes",
      "sonner",
      "react-hook-form",
      "@hookform/resolvers",
      "tw-animate-css",
      "tailwindcss",
      "@tailwindcss/postcss",
    ])
      expect(dependencies, name).toHaveProperty(name);
    for (const name of ["clsx", "tailwind-merge"])
      expect({ ...dependencies, ...devDependencies }, name).not.toHaveProperty(name);
  });

  it("AC3-16 the shadcn CLI is a devDependency only, and axe is installed (story files list)", () => {
    expect(dependencies).not.toHaveProperty("shadcn");
    expect(devDependencies).toHaveProperty("shadcn");
    expect(devDependencies).toHaveProperty("@axe-core/playwright");
  });
});
