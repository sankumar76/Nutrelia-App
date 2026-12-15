import { describe, expect, it } from "vitest";
import {
  R1_ARIA_GAP_PATHS,
  R1_LINE_GAP_PATHS,
  ROUTES,
  registryProblems,
  type RouteEntry,
} from "../../e2e/routes";
import { contextOptionsFor, titleFor } from "../../e2e/support/registry";
import { MATRIX_WIDTHS, SCAN_WIDTHS } from "../../e2e/support/viewports";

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
    ]);
    expect(byPath("/login")?.requiredFields).toEqual(["User ID or email", "Password"]);
  });

  it("waives the R-1 rule only for the two forms ruled in C58 (NUT-107, NUT-108)", () => {
    expect([...R1_ARIA_GAP_PATHS].sort()).toEqual(["/login", "/register"]);
    expect([...R1_LINE_GAP_PATHS].sort()).toEqual(["/login", "/register"]);
    const formPaths = new Set(
      ROUTES.filter((r) => r.requiredFields !== undefined).map((r) => r.path),
    );
    for (const path of [...R1_ARIA_GAP_PATHS, ...R1_LINE_GAP_PATHS]) {
      expect(formPaths.has(path), `${path} is a form row`).toBe(true);
    }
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
