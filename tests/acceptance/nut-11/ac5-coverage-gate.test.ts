import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fail, failFromError, ok } from "../../../src/lib/result";
import { AppError } from "../../../src/lib/errors";
import { ROOT, readText } from "./helpers";

function filesUnder(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

describe("AC-5: coverage gate on src/lib/**", () => {
  const config = readText("vitest.config.ts");

  it("AC5-01 the gate is 80% lines, measured on src/lib/** only, per file", () => {
    expect(config).toContain('provider: "v8"');
    expect(config).toContain('include: ["src/lib/**/*.ts"]');
    expect(config).toContain('exclude: ["src/lib/**/*.test.ts"]');
    expect(config).toMatch(/thresholds:\s*\{\s*lines:\s*80,\s*perFile:\s*true\s*\}/);
  });

  it("AC5-01 unit tests are discovered next to the code and under tests/", () => {
    expect(config).toContain('"src/**/*.test.ts"');
    expect(config).toContain('"tests/**/*.test.ts"');
  });

  it("AC5-05 the threshold is not a repo-wide average (the include is scoped to src/lib)", () => {
    // A broad coverage include such as "src/**" would let well-tested server code mask src/lib.
    expect(config).not.toMatch(/coverage:[\s\S]*include:\s*\[\s*"src\/\*\*"/);
  });

  it("AC5-06 Result has the architecture section 6 shape and no stray fieldErrors key", () => {
    expect(ok(42)).toEqual({ ok: true, data: 42 });
    const failed = fail("VALIDATION", "Invalid");
    expect(failed).toEqual({ ok: false, error: { code: "VALIDATION", message: "Invalid" } });
    // exactOptionalPropertyTypes: an absent field must be absent, not `undefined`
    expect("fieldErrors" in (failed.ok ? {} : failed.error)).toBe(false);
    const withFields = fail("VALIDATION", "Invalid", { fieldErrors: { email: ["required"] } });
    expect(withFields.ok ? null : withFields.error.fieldErrors).toEqual({ email: ["required"] });
  });

  it("AC5-06 narrowing on `ok` exposes data or error", () => {
    const result = ok("value") as ReturnType<typeof ok<string>> | ReturnType<typeof fail>;
    if (result.ok) expect(result.data).toBe("value");
    else throw new Error("expected ok");
  });

  it("AC5-07 failFromError carries code, message and field errors from the typed error", () => {
    const error = new AppError("CONFLICT", "Already exists", { fieldErrors: { name: ["taken"] } });
    expect(failFromError(error)).toEqual({
      ok: false,
      error: { code: "CONFLICT", message: "Already exists", fieldErrors: { name: ["taken"] } },
    });
  });

  it("AC5-08 src/lib is pure: no node:*, fs, fetch, process.env or server/app imports", () => {
    const forbidden = [
      /from\s+["']node:/,
      /from\s+["'](fs|path|child_process|http|https|net|os)["']/,
      /\bfetch\(/,
      /process\.env/,
      /from\s+["'](\.\.\/)+(server|app|components|actions)\//,
      /from\s+["']@\/(server|app|components|actions)\//,
      /["']server-only["']/,
    ];
    const sources = filesUnder(join(ROOT, "src", "lib")).filter((file) => file.endsWith(".ts"));
    expect(sources.length).toBeGreaterThanOrEqual(3);
    for (const file of sources) {
      const text = readFileSync(file, "utf8");
      for (const pattern of forbidden) {
        expect(pattern.test(text), `${file} matches ${String(pattern)}`).toBe(false);
      }
    }
  });
});
