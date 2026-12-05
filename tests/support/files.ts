import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse } from "yaml";

// Shared readers for the tests that inspect repository files (package.json, workflow, compose).
// Parsed JSON and YAML are `unknown` until they pass a shape check, so no test casts unvalidated
// data (coding standards section 10).

/** Repository root (tests run from it). */
export const ROOT = resolve(import.meta.dirname, "..", "..");

export function readText(relativePath: string): string {
  return readFileSync(resolve(ROOT, relativePath), "utf8");
}

/** Narrows an unknown value to a plain object, or throws. */
export function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("expected an object");
  }
  // cast: the checks above prove a non-null, non-array object.
  return value as Record<string, unknown>;
}

/** Narrows an unknown value to an array, or throws. */
export function asArray(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new Error("expected an array");
  return value;
}

/** Narrows an unknown value to a string, or throws. */
export function asString(value: unknown): string {
  if (typeof value !== "string") throw new Error("expected a string");
  return value;
}

export function readJson(relativePath: string): Record<string, unknown> {
  return asRecord(JSON.parse(readText(relativePath)));
}

export function readYaml(relativePath: string): Record<string, unknown> {
  return asRecord(parse(readText(relativePath)));
}

/** Every file below a repository directory, as forward-slash paths relative to the root. */
export function filesUnder(directory: string): string[] {
  return readdirSync(resolve(ROOT, directory)).flatMap((name) => {
    const path = join(directory, name).replaceAll("\\", "/");
    return statSync(resolve(ROOT, path)).isDirectory() ? filesUnder(path) : [path];
  });
}
