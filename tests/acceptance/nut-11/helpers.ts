import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "yaml";

/** Repository root (tests run from it). */
export const ROOT = resolve(import.meta.dirname, "..", "..", "..");

export function readText(relativePath: string): string {
  return readFileSync(resolve(ROOT, relativePath), "utf8");
}

export function readJson(relativePath: string): Record<string, unknown> {
  return JSON.parse(readText(relativePath)) as Record<string, unknown>;
}

export function readYaml(relativePath: string): Record<string, unknown> {
  return parse(readText(relativePath)) as Record<string, unknown>;
}

/** Narrow an unknown value to a plain object. */
export function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("expected an object");
  }
  return value as Record<string, unknown>;
}

export function asArray(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new Error("expected an array");
  return value as unknown[];
}

/** Runs git in the repository and returns trimmed stdout. */
export function git(...args: string[]): string {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
}

/** All step objects of a workflow job. */
export function stepsOf(workflow: Record<string, unknown>, job: string): Record<string, unknown>[] {
  const jobs = asRecord(workflow["jobs"]);
  return asArray(asRecord(jobs[job])["steps"]).map(asRecord);
}
