import { describe, expect, it } from "vitest";
import { ROUTES, registryProblems, type RouteEntry } from "../../e2e/routes";
import { contextOptionsFor, titleFor } from "../../e2e/support/registry";
import { MATRIX_WIDTHS, SCAN_WIDTHS } from "../../e2e/support/viewports";
import { readText } from "../support/files";

// NUT-16 AC-1, AC-6: the route registry that drives the four e2e specs is a plain data module, and
// a duplicate or malformed row is caught here, before a browser starts.

describe("e2e/routes.ts (AC-6)", () => {
  it("is valid: unique names and paths, absolute paths, real HTTP statuses", () => {
    expect(registryProblems(ROUTES)).toEqual([]);
  });

  // Looked up by path, so adding a row for any other screen never changes this test (AC-6).
  const statusOf = (path: string): number | undefined =>
    ROUTES.find((route) => route.path === path)?.status;

  it("keeps the Diary at a fixed date and both not-found pages, each not-found row expecting 404", () => {
    expect(ROUTES.map((route) => route.path)).toEqual(
      expect.arrayContaining(["/diary/2026-11-18", "/diary/not-a-date", "/qa-missing"]),
    );
    expect(statusOf("/diary/not-a-date")).toBe(404);
    expect(statusOf("/qa-missing")).toBe(404);
  });

  it("pins the Tab order of every row, so the keyboard check has an expected list that is not read from the page", () => {
    expect(ROUTES.filter((route) => route.mainTabOrder === undefined).map((r) => r.name)).toEqual(
      [],
    );
  });

  it("accepts a normal page, a not-found page and a signed-in page without any other change", () => {
    const rows = [
      { name: "A", path: "/a", auth: false },
      { name: "B", path: "/b", auth: true, status: 404 },
      { name: "C", path: "/c", auth: true, finalPath: "/login" },
    ];
    expect(registryProblems(rows)).toEqual([]);
  });

  const row = (overrides: Partial<RouteEntry>): RouteEntry => ({
    name: "Sample",
    path: "/sample",
    auth: false,
    ...overrides,
  });

  it("reports an empty registry", () => {
    expect(registryProblems([])).toEqual(["the registry is empty"]);
  });

  it("reports a duplicate name and a duplicate path", () => {
    const problems = registryProblems([row({}), row({ path: "/other" }), row({ name: "Two" })]);
    expect(problems).toEqual(["duplicate name: Sample", "duplicate path: /sample"]);
  });

  it("reports a path without a leading slash, with a query, or with a hash", () => {
    for (const path of ["sample", "/sample?x=1", "/sample#top"]) {
      expect(registryProblems([row({ path })])).toHaveLength(1);
    }
  });

  it("reports an impossible status and a relative final path", () => {
    expect(registryProblems([row({ status: 99 })])).toEqual([
      "Sample: status 99 is not an HTTP status",
    ]);
    expect(registryProblems([row({ finalPath: "login" })])).toEqual([
      'Sample: finalPath must start with "/"',
    ]);
  });

  it("lists the required inputs of every auth form row, so the R-1 rule has something to check", () => {
    const byPath = (path: string): RouteEntry | undefined =>
      ROUTES.find((route) => route.path === path);
    expect(byPath("/register")?.requiredFields).toEqual([
      "User ID",
      "Email",
      "Date of birth",
      "Password",
      // The consent tick box of sign-up (NUT-119, UX 4.9.2).
      "I agree to how Nutrelia uses my data.",
    ]);
    expect(byPath("/login")?.requiredFields).toEqual(["User ID or email", "Password"]);
  });

  // C60 / D-035: the R-1 waiver (`test.fail` plus the R1_*_GAP_PATHS sets) is gone and must stay gone.
  // Register and Log in meet the rule, so the required-fields spec has no expected failure at all.
  describe("no R-1 waiver (C60, NUT-107, NUT-108)", () => {
    const WAIVER = /\bR1_\w*GAP|test\.(fail|fixme)\s*\(|KNOWN GAP/;

    it("leaves no waiver set or expected-failure marker in the registry or the R-1 spec", () => {
      for (const file of ["e2e/routes.ts", "e2e/required-fields.spec.ts", "e2e/support/forms.ts"]) {
        expect(readText(file), file).not.toMatch(WAIVER);
      }
    });

    it("would catch a waiver being added back", () => {
      expect("export const R1_ARIA_GAP_PATHS = new Set(['/login']);").toMatch(WAIVER);
      expect("test.fail(set.has(route.path), 'gap');").toMatch(WAIVER);
      expect("test.fail(false, 'gap');").toMatch(WAIVER);
      expect("// KNOWN GAP").toMatch(WAIVER);
    });

    // QLT-02: a waiver can also be a skip keyed on the path, a set under a new name, or a path filter
    // in a helper. The spec and the helper work from the row's labels only, never from its path.
    const PATH_FILTER = /\broute\.path\b|\bpath\s*(===|!==|==|!=)\s*["'`]\//;
    const RULED_SKIP = "test.skip(route.allFieldsRequired !== true";

    it("keeps one ruled skip in the R-1 spec, and no path filter in the spec or the helper", () => {
      const spec = readText("e2e/required-fields.spec.ts");
      expect(spec.match(/\btest\.skip\s*\(/g) ?? []).toHaveLength(1);
      expect(spec).toContain(RULED_SKIP);
      expect(spec).toContain('import { ROUTES, type RouteEntry } from "./routes";');
      for (const [file, text] of [
        ["e2e/required-fields.spec.ts", spec],
        ["e2e/support/forms.ts", readText("e2e/support/forms.ts")],
      ] as const) {
        expect(text, file).not.toMatch(PATH_FILTER);
      }
    });

    it("would catch a skip keyed on the path, a renamed set or a path filter in the helper", () => {
      expect("test.skip(route.path === '/login', 'gap');").toMatch(PATH_FILTER);
      expect("const GAPS = new Set(['/login']); test.skip(GAPS.has(route.path));").toMatch(
        PATH_FILTER,
      );
      expect("if (route.path === '/login') return [];").toMatch(PATH_FILTER);
      expect("if (path === '/login') return [];").toMatch(PATH_FILTER);
      expect("test.skip(route.allFieldsRequired !== true, 'x');").not.toMatch(PATH_FILTER);
    });

    it("keeps Register and Log in as rows that must meet the rule, every field required", () => {
      for (const path of ["/register", "/login"]) {
        const row = ROUTES.find((r) => r.path === path);
        expect(row?.allFieldsRequired, path).toBe(true);
        expect((row?.requiredFields ?? []).length, path).toBeGreaterThan(0);
      }
    });
  });

  it("reports duplicate or empty required-field labels and an all-required form without fields", () => {
    expect(registryProblems([row({ requiredFields: ["Name", "Name"] })])).toEqual([
      "Sample: requiredFields must be non-empty and unique",
    ]);
    expect(registryProblems([row({ requiredFields: [" "] })])).toHaveLength(1);
    expect(registryProblems([row({ allFieldsRequired: true })])).toEqual([
      "Sample: allFieldsRequired needs requiredFields",
    ]);
    expect(registryProblems([row({ requiredFields: ["Name"], allFieldsRequired: true })])).toEqual(
      [],
    );
  });

  it("rejects a 3xx status, which the browser can never show, and points to finalPath", () => {
    for (const status of [301, 302, 307, 399]) {
      const problems = registryProblems([row({ status })]);
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain("use finalPath");
    }
  });
});

describe("e2e support (AC-1, AC-2)", () => {
  it("opens a guest row in a clean context and a signed-in row in the default one", () => {
    expect(contextOptionsFor({ name: "G", path: "/g", auth: false })).toEqual({
      storageState: { cookies: [], origins: [] },
    });
    expect(contextOptionsFor({ name: "S", path: "/s", auth: true })).toEqual({});
  });

  it("names every test after the row and the width", () => {
    expect(titleFor({ name: "Diary", path: "/d", auth: true }, { width: 360, height: 740 })).toBe(
      "Diary at 360 px",
    );
  });

  it("checks the six widths of the matrix and the two of the per-row scans", () => {
    expect(MATRIX_WIDTHS.map((size) => size.width)).toEqual([360, 767, 768, 1023, 1024, 1440]);
    expect(SCAN_WIDTHS.map((size) => size.width)).toEqual([360, 1440]);
  });
});
