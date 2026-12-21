import { describe, expect, it } from "vitest";
import { AppError, ERROR_CODES, httpStatusFor, isAppError } from "./errors";

describe("errors (AC-5)", () => {
  it("defines the nine architecture error codes", () => {
    expect(ERROR_CODES).toEqual([
      "VALIDATION",
      "UNAUTHENTICATED",
      "EMAIL_UNVERIFIED",
      "FORBIDDEN",
      "NOT_FOUND",
      "CONFLICT",
      "PAYLOAD_TOO_LARGE",
      "RATE_LIMITED",
      "INTERNAL",
    ]);
  });

  it.each([
    ["VALIDATION", 400],
    ["UNAUTHENTICATED", 401],
    ["EMAIL_UNVERIFIED", 403],
    ["FORBIDDEN", 403],
    ["NOT_FOUND", 404],
    ["CONFLICT", 409],
    ["PAYLOAD_TOO_LARGE", 413],
    ["RATE_LIMITED", 429],
    ["INTERNAL", 500],
  ] as const)("maps %s to HTTP %i", (code, status) => {
    expect(httpStatusFor(code)).toBe(status);
  });

  it("carries code, message and field errors on AppError", () => {
    const error = new AppError("VALIDATION", "Invalid input", {
      fieldErrors: { email: ["required"] },
    });
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("AppError");
    expect(error.code).toBe("VALIDATION");
    expect(error.message).toBe("Invalid input");
    expect(error.fieldErrors).toEqual({ email: ["required"] });
  });

  it("leaves every optional detail undefined when none is given", () => {
    const error = new AppError("INTERNAL", "Something went wrong");
    expect(error.fieldErrors).toBeUndefined();
    expect(error.retryAfter).toBeUndefined();
    expect(error.requestId).toBeUndefined();
  });

  it("exposes retryAfter and requestId (NUT-97 AC-18 c)", () => {
    const error = new AppError("RATE_LIMITED", "Wait", { retryAfter: 900, requestId: "req-1" });
    expect(error.retryAfter).toBe(900);
    expect(error.requestId).toBe("req-1");
  });

  it("recognises AppError instances only", () => {
    expect(isAppError(new AppError("NOT_FOUND", "Missing"))).toBe(true);
    expect(isAppError(new Error("plain"))).toBe(false);
    expect(isAppError("NOT_FOUND")).toBe(false);
  });
});
