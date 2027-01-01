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
    expect(fail("VALIDATION", "Invalid", { fieldErrors: { name: ["too_long"] } })).toEqual({
      ok: false,
      error: { code: "VALIDATION", message: "Invalid", fieldErrors: { name: ["too_long"] } },
    });
  });

  it("includes retryAfter and requestId when given, and no other optional key (NUT-97 AC-18 c)", () => {
    expect(fail("RATE_LIMITED", "Wait", { retryAfter: 900 })).toEqual({
      ok: false,
      error: { code: "RATE_LIMITED", message: "Wait", retryAfter: 900 },
    });
    expect(fail("INTERNAL", "Oops", { requestId: "req-1" })).toEqual({
      ok: false,
      error: { code: "INTERNAL", message: "Oops", requestId: "req-1" },
    });
    const all = fail("RATE_LIMITED", "Wait", {
      fieldErrors: { a: ["b"] },
      retryAfter: 60,
      requestId: "req-2",
    });
    expect(all).toEqual({
      ok: false,
      error: {
        code: "RATE_LIMITED",
        message: "Wait",
        fieldErrors: { a: ["b"] },
        retryAfter: 60,
        requestId: "req-2",
      },
    });
  });

  it("includes a reason when given, and a typed error keeps it (NUT-119 AC-2)", () => {
    const expected = {
      ok: false,
      error: { code: "VALIDATION", message: "No", reason: "UNDERAGE" },
    };
    expect(fail("VALIDATION", "No", { reason: "UNDERAGE" })).toEqual(expected);
    expect(failFromError(new AppError("VALIDATION", "No", { reason: "UNDERAGE" }))).toEqual(
      expected,
    );
  });

  it("copies no key that is not set, so a serialised result holds no undefined (AC-18 c)", () => {
    const result = fail("NOT_FOUND", "Missing", {});
    expect(Object.keys(!result.ok ? result.error : {})).toEqual(["code", "message"]);
  });

  it("converts a typed error into a failed result", () => {
    const error = new AppError("CONFLICT", "Already exists", {
      fieldErrors: { id: ["duplicate"] },
    });
    expect(failFromError(error)).toEqual({
      ok: false,
      error: { code: "CONFLICT", message: "Already exists", fieldErrors: { id: ["duplicate"] } },
    });
  });

  it("passes the retryAfter and requestId of a typed error through unchanged", () => {
    const error = new AppError("RATE_LIMITED", "Wait", { retryAfter: 3600, requestId: "req-3" });
    expect(failFromError(error)).toEqual({
      ok: false,
      error: { code: "RATE_LIMITED", message: "Wait", retryAfter: 3600, requestId: "req-3" },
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
