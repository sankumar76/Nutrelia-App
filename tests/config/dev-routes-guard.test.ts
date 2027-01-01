import { readdirSync, type Dirent } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { DEV_ROUTES } from "../../e2e/dev-routes";

// NUT-98 AC-6, AC-7: a route added under src/app/dev/ must also be on the e2e route list, where it
// gets the key-gate checks. The scan is route-agnostic: any directory that holds a page or a route
// handler counts, at any depth.

const DEV_ROOT = join(process.cwd(), "src", "app", "dev");
const ENTRY_FILE = /^(page|route)\.(tsx?|jsx?)$/;

/** The URL a directory under src/app/dev serves, or `undefined` when it is private. */
function urlOf(directory: string): string | undefined {
  const segments = relative(DEV_ROOT, directory)
    .split(sep)
    .filter((segment) => segment !== "");
  // `_name` folders are private to the router; `(group)` folders add no URL segment.
  if (segments.some((segment) => segment.startsWith("_"))) return undefined;
  const visible = segments.filter((segment) => !/^\(.*\)$/.test(segment));
  return `/dev${visible.map((segment) => `/${segment}`).join("")}`;
}

/** Every route under `root`, as the URL (or pattern, for a dynamic segment) it serves. */
function routesUnder(root: string): string[] {
  const entries: Dirent[] = readdirSync(root, { withFileTypes: true });
  const url = urlOf(root);
  const hasEntry = entries.some((entry) => entry.isFile() && ENTRY_FILE.test(entry.name));
  const own = hasEntry && url !== undefined ? [url] : [];
  const nested = entries
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => routesUnder(join(root, entry.name)));
  return [...own, ...nested];
}

describe("the /dev route list (AC-6, AC-7)", () => {
  it("lists every route under src/app/dev/ for the key-gate e2e", () => {
    const missing = routesUnder(DEV_ROOT).filter((route) => !DEV_ROUTES.includes(route));
    expect(missing, `add these to e2e/dev-routes.ts: ${missing.join(", ")}`).toEqual([]);
  });

  it("lists no route that does not exist", () => {
    const real = routesUnder(DEV_ROOT);
    expect(DEV_ROUTES.filter((route) => !real.includes(route))).toEqual([]);
  });

  it("finds the three developer pages that exist today", () => {
    expect(routesUnder(DEV_ROOT).toSorted()).toEqual([
      "/dev/components",
      "/dev/fail",
      "/dev/outbox",
    ]);
  });
});
