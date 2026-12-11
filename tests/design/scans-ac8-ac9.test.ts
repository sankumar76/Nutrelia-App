import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT } from "../support/files";
import { collectSourceFiles } from "./source-files";

// NUT-14 QLT-07: two "nowhere else" clauses that had no check. AC-8: the logo gradient tokens and
// any gradient appear only in the logo component and the stylesheet. AC-9: the component gallery
// is built only from `components/ui` and `components/common`. (Per-component focus rings, AC-7,
// are checked in a real browser by QA case AC7-01.)

function shippedSources(): string[] {
  return collectSourceFiles(resolve(ROOT, "src"))
    .map((path) => relative(ROOT, path).replaceAll("\\", "/"))
    .filter((path) => !/\.test\.tsx?$/.test(path));
}

const GRADIENT_OWNERS = ["src/components/common/logo.tsx", "src/app/globals.css"];

/** Module specifiers of every `import ... from "x"` and `import "x"` in a source text. */
function importSpecifiers(source: string): string[] {
  return [...source.matchAll(/^\s*import\s+(?:[^"';]*?\s+from\s+)?["']([^"']+)["']/gm)].flatMap(
    (match) => (match[1] === undefined ? [] : [match[1]]),
  );
}

describe("AC-8: the logo gradient is used nowhere else", () => {
  it("keeps --logo-a, --logo-b and any gradient inside the logo and the stylesheet", () => {
    const files = shippedSources();
    expect(files.length).toBeGreaterThan(20); // not vacuous
    for (const owner of GRADIENT_OWNERS) expect(files).toContain(owner);

    const hits = files
      .filter((path) => !GRADIENT_OWNERS.includes(path))
      .filter((path) => /--logo-[ab]\b|gradient/i.test(readFileSync(resolve(ROOT, path), "utf8")));
    expect(hits).toEqual([]);
  });

  it("finds the gradient in the logo component (the scan can see it)", () => {
    const logo = readFileSync(resolve(ROOT, "src/components/common/logo.tsx"), "utf8");
    expect(logo).toMatch(/--logo-a/);
  });
});

describe("AC-9: the component gallery is built from ui and common parts only", () => {
  const ALLOWED = [/^@\/components\/ui\//, /^@\/components\/common\//, /^@\/lib\//, /^\.\//];
  const isProjectPath = (specifier: string) =>
    specifier.startsWith("@/") || specifier.startsWith(".");

  it("imports project code only from components/ui, components/common and lib", () => {
    const gallery = shippedSources().filter((path) => path.startsWith("src/components/dev/"));
    expect(gallery.length).toBeGreaterThan(1); // not vacuous

    const offenders = gallery.flatMap((path) =>
      importSpecifiers(readFileSync(resolve(ROOT, path), "utf8"))
        .filter(isProjectPath)
        .filter((specifier) => !ALLOWED.some((pattern) => pattern.test(specifier)))
        .map((specifier) => `${path} imports ${specifier}`),
    );
    expect(offenders).toEqual([]);
  });

  it("rejects an import from a feature module (the check can fail)", () => {
    const sample = 'import { x } from "@/server/foo";\nimport "@/lib/zod-config";\n';
    expect(importSpecifiers(sample)).toEqual(["@/server/foo", "@/lib/zod-config"]);
    expect(ALLOWED.some((pattern) => pattern.test("@/server/foo"))).toBe(false);
  });
});
