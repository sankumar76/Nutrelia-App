import { describe, expect, it } from "vitest";
import { ROUTES, registryProblems, type RouteEntry } from "../../e2e/routes";
import { contextOptionsFor, titleFor } from "../../e2e/support/registry";
import { AXE_WIDTHS, MATRIX_WIDTHS } from "../../e2e/support/viewports";

// NUT-16 AC-1, AC-6: the route registry that drives the four e2e specs is a plain data module, and
// a duplicate or malformed row is caught here, before a browser starts.

describe("e2e/routes.ts (AC-6)", () => {
  it("is valid: unique names and paths, absolute paths, real HTTP statuses", () => {
    expect(registryProblems(ROUTES)).toEqual([]);
  });

  it("holds the Sprint 1 screens that exist: the Diary at a fixed date and both not-found pages", () => {
    expect(ROUTES.map((route) => route.path)).toEqual(
      expect.arrayContaining(["/diary/2026-11-18", "/diary/not-a-date", "/qa-missing"]),
    );
    const notFound = ROUTES.filter((route) => route.path !== "/diary/2026-11-18");
    expect(notFound.every((route) => route.status === 404)).toBe(true);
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

  it("checks the six widths of the matrix and the two of axe", () => {
    expect(MATRIX_WIDTHS.map((size) => size.width)).toEqual([360, 767, 768, 1023, 1024, 1440]);
    expect(AXE_WIDTHS.map((size) => size.width)).toEqual([360, 1440]);
  });
});
