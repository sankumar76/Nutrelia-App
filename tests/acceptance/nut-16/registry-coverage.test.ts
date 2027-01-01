import { describe, expect, it } from "vitest";
import { ROUTES } from "../../../e2e/routes";
import { filesUnder, read, REGISTRY_SPECS, uncovered, urlOf } from "./oracle";

// QA acceptance, NUT-16 AC-1 (the route list), AC-2 (the helper's rule set), AC-6 (adding a screen
// needs one change). Cases AC1-10, AC2-03, AC6-01, AC6-03, AC6-04, AC6-05, AC6-06 of
// docs/07-qa/NUT-16-test-cases.md. Pure source and data checks: no browser.

const registryPaths = ROUTES.map((route) => route.path);
const rowFor = (path: string) => ROUTES.find((route) => route.path === path);

describe("AC1-10 the registry reaches every Sprint 1 screen, in the right context", () => {
  // QA's own list (not read from the registry): what AC-1 names, plus /more by the PO ruling 14731.
  const SCREENS = [
    { name: "Diary", test: (p: string) => /^\/diary\/\d{4}-\d{2}-\d{2}$/u.test(p), auth: true },
    { name: "Register", test: (p: string) => p === "/register", auth: false },
    { name: "Log in", test: (p: string) => p === "/login", auth: false },
    { name: "More", test: (p: string) => p === "/more", auth: true },
  ] as const;

  for (const screen of SCREENS) {
    it(`${screen.name} has a row, with auth ${String(screen.auth)}`, () => {
      const rows = ROUTES.filter((route) => screen.test(route.path));
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) expect(row.auth).toBe(screen.auth);
    });
  }

  it("has a not-found row inside the shell (signed in) and one without it (guest), both expecting 404", () => {
    expect(rowFor("/diary/not-a-date")).toMatchObject({ auth: true, status: 404 });
    expect(rowFor("/qa-missing")).toMatchObject({ auth: false, status: 404 });
  });

  it("never lists a path twice or a row without a name (AC6-03)", () => {
    expect(new Set(registryPaths).size).toBe(registryPaths.length);
    expect(new Set(ROUTES.map((row) => row.name)).size).toBe(ROUTES.length);
  });
});

describe("AC6-04 reverse coverage: a screen added later and forgotten fails here", () => {
  // Everything under src/app that serves a URL and is NOT a registry row, with the reason.
  const EXCLUDED: Record<string, string> = {
    "/": "redirects to the Diary (src/app/page.tsx), recorded in nut-15 specs",
    "/diary": "redirects to today's Diary",
    "/api/health": "API, JSON, not a screen",
    "/api/live": "API, JSON, not a screen",
    "/dev/components": "developer gallery, covered by the NUT-14 specs",
    "/dev/outbox": "developer tool, gated by APP_ENV, covered by the NUT-13 specs",
    "/dev/fail": "deliberate failure probe for the alert path, covered by the NUT-153 specs",
  };

  const served = filesUnder("src/app")
    .filter((file) => /\/(page\.tsx|route\.ts)$/u.test(file))
    .map(urlOf);

  it("finds the screens it expects (the scan itself works)", () => {
    expect(served).toEqual(
      expect.arrayContaining(["/register", "/login", "/more", "/diary/[date]"]),
    );
  });

  it("every served screen is in the registry or excluded with a reason", () => {
    expect(uncovered(served, registryPaths, Object.keys(EXCLUDED))).toEqual([]);
  });

  it("is not vacuous: a new page with no row, or a row for it removed, is reported by name", () => {
    expect(uncovered([...served, "/qa-sample"], registryPaths, Object.keys(EXCLUDED))).toEqual([
      "/qa-sample",
    ]);
    expect(
      uncovered(
        served,
        registryPaths.filter((path) => path !== "/register"),
        Object.keys(EXCLUDED),
      ),
    ).toEqual(["/register"]);
    expect(
      uncovered(
        ["/diary/[date]"],
        registryPaths.filter((path) => !path.startsWith("/diary/2")),
        [],
      ),
    ).toEqual(["/diary/[date]"]);
  });

  it("has a registry row for each not-found.tsx (root and the (app) group)", () => {
    const notFoundFiles = filesUnder("src/app").filter((file) => file.endsWith("/not-found.tsx"));
    expect(notFoundFiles.map(urlOf).sort()).toEqual(["/", "/"]);
    expect(
      ROUTES.filter((row) => row.status === 404)
        .map((row) => row.auth)
        .sort(),
    ).toEqual([false, true]);
  });

  it("keeps no stale exclusion (every excluded path still exists)", () => {
    for (const url of Object.keys(EXCLUDED)) expect(served).toContain(url);
  });
});

describe("AC6-01 the README tells a developer what to do", () => {
  const readme = read("README.md");
  it("has the section 'Adding a screen to the matrix' that names e2e/routes.ts, an example row and the commands", () => {
    expect(readme).toContain("## Adding a screen to the matrix");
    const section = readme.slice(readme.indexOf("## Adding a screen to the matrix"));
    expect(section).toContain("e2e/routes.ts");
    expect(section).toContain("auth: false");
    expect(section).toContain("npm run build");
    expect(section).toContain("npx playwright test");
    expect(section).toMatch(/names the row and width/u);
  });
});

describe("AC6-03 the registry specs iterate the registry and hard-code no screen", () => {
  for (const spec of REGISTRY_SPECS) {
    it(`${spec} loops over ROUTES and names no screen path`, () => {
      const source = read(spec);
      expect(source).toMatch(/for \(const route of ROUTES\)/u);
      for (const literal of [
        '"/register"',
        '"/login"',
        '"/more"',
        "'/register'",
        "'/login'",
        "'/more'",
      ]) {
        expect(source).not.toContain(literal);
      }
    });
  }
});

describe("AC6-05 a dynamic route is a concrete path, and the README says so", () => {
  it("lists /diary/<fixed date>, and the README tells how to add a dynamic route", () => {
    expect(registryPaths).toContain("/diary/2026-11-18");
    expect(read("README.md")).toMatch(/dynamic route a concrete value/u);
  });
});

describe("AC2-03 the axe helper does not narrow the scan", () => {
  const source = read("e2e/support/axe.ts");
  const specs = REGISTRY_SPECS.map((spec) => read(spec)).join("\n");
  it("runs the WCAG 2.2 AA and best-practice tags and fails on serious and critical", () => {
    for (const tag of ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]) {
      expect(source).toContain(`"${tag}"`);
    }
    expect(source).toMatch(/new Set\(\["serious", "critical"\]\)/u);
  });
  it("never disables a rule or narrows the page, in the helper or in the registry specs", () => {
    for (const forbidden of [".disableRules(", ".exclude(", ".include(", ".withRules("]) {
      expect(source).not.toContain(forbidden);
      expect(specs).not.toContain(forbidden);
    }
  });
});

describe("AC6-06 the helpers are documented and do not import app code", () => {
  const helpers = filesUnder("e2e/support").filter((file) =>
    /(viewports|axe|theme|registry|overflow|motion|keyboard|forms|guest)\.ts$/u.test(file),
  );
  it("finds the helpers", () => {
    expect(helpers.length).toBeGreaterThanOrEqual(8);
  });
  for (const file of helpers) {
    it(`${file} documents what it does before its first export and imports nothing from src`, () => {
      const source = read(file);
      const beforeExport = source.slice(0, source.search(/^export /mu));
      expect(beforeExport).toMatch(/\/\/|\/\*\*/u);
      expect(source).not.toMatch(/from "\.\.\/\.\.\/src|from "@\//u);
    });
  }
});
