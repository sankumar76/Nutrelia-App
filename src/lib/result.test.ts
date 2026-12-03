import { describe, expect, it } from "vitest";
import { AppError } from "./errors";
import { fail, failFromError, ok } from "./result";

describe("result (AC-5)", () => {
  it("wraps data in a successful result", () => {
    expect(ok({ id: 1 })).toEqual({ ok: true, data: { id: 1 } });
  });

  it("builds a failed result without fieldErrors when none are given", () => {
    const result = fail("NOT_FOUND", "Missing");
    expect(result).toEqual({ ok: false, error: { code: "NOT_FOUND", message: "Missing" } });
    expect(!result.ok && "fieldErrors" in result.error).toBe(false);
  });

  it("includes fieldErrors when given", () => {
    expect(fail("VALIDATION", "Invalid", { name: ["too_long"] })).toEqual({
      ok: false,
      error: { code: "VALIDATION", message: "Invalid", fieldErrors: { name: ["too_long"] } },
    });
  });

  it("converts a typed error into a failed result", () => {
    const error = new AppError("CONFLICT", "Already exists", { id: ["duplicate"] });
    expect(failFromError(error)).toEqual({
      ok: false,
      error: { code: "CONFLICT", message: "Already exists", fieldErrors: { id: ["duplicate"] } },
    });
  });

  it("narrows on the ok flag", () => {
    const result = ok(5);
    if (result.ok) {
      expect(result.data + 1).toBe(6);
    } else {
      expect.unreachable("expected a successful result");
    }
  });
});
