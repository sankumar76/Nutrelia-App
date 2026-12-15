import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

// QA's own reading of the repository for the NUT-16 acceptance tests. It imports nothing from
// `e2e/support/*`, so a mistake in the developer's helpers cannot hide itself here
// (docs/07-qa/NUT-16-test-cases.md section 1, "Independent oracle").

export const ROOT = resolve(import.meta.dirname, "..", "..", "..");

export function read(relativePath: string): string {
  return readFileSync(resolve(ROOT, relativePath), "utf8");
}

function walk(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

/** Every file under `relativeDirectory`, as repository-relative paths with forward slashes. */
export function filesUnder(relativeDirectory: string): string[] {
  return walk(resolve(ROOT, relativeDirectory)).map((path) =>
    relative(ROOT, path).split("\\").join("/"),
  );
}

/**
 * The URL path a Next.js app-router file serves: route groups `(x)` vanish, `[date]` stays as a
 * placeholder. `not-found.tsx` and `error.tsx` serve the folder they sit in.
 */
export function urlOf(file: string): string {
  const folder = file
    .replace(/^src\/app/u, "")
    .replace(/\/[^/]+$/u, "")
    .split("/")
    .filter((part) => part !== "" && !/^\(.*\)$/u.test(part))
    .join("/");
  return `/${folder}`;
}

/** The four registry-driven specs the README promises cover a new row. */
export const REGISTRY_SPECS = [
  "e2e/viewport-matrix.spec.ts",
  "e2e/a11y.spec.ts",
  "e2e/keyboard.spec.ts",
  "e2e/reduced-motion.spec.ts",
] as const;

/**
 * The served URLs that have neither a registry row nor an exclusion. `/diary/[date]` counts as
 * covered by any concrete dated Diary path.
 */
export function uncovered(
  served: readonly string[],
  registryPaths: readonly string[],
  excluded: readonly string[],
): string[] {
  return served.filter((url) => {
    const covered =
      url === "/diary/[date]"
        ? registryPaths.some((path) => /^\/diary\/\d{4}-\d{2}-\d{2}$/u.test(path))
        : registryPaths.includes(url);
    return !covered && !excluded.includes(url);
  });
}
