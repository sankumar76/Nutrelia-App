import { describe, expect, it } from "vitest";
import {
  ATTEMPT_RETENTION_SECONDS,
  LOGIN_LIMITS,
  RETRY_AFTER_SECONDS,
  SIGNUP_LIMITS,
  type ActionLimits,
} from "./rate-limits";

function limitOf(action: ActionLimits, keyType: string) {
  return action.keys.find((key) => key.keyType === keyType);
}

describe("rate limits (NUT-97 AC-9 to AC-12, AC-18 d)", () => {
  it("fixes retryAfter per action as a positive whole number", () => {
    expect(RETRY_AFTER_SECONDS).toEqual({ LOGIN: 900, SIGNUP: 3600 });
    expect(LOGIN_LIMITS.retryAfter).toBe(900);
    expect(SIGNUP_LIMITS.retryAfter).toBe(3600);
    for (const value of Object.values(RETRY_AFTER_SECONDS)) {
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThan(0);
    }
  });

  it("allows 5 failed log-ins in 15 minutes per account and per IP (AUTH-06)", () => {
    expect(limitOf(LOGIN_LIMITS, "ACCOUNT")).toEqual({
      keyType: "ACCOUNT",
      limit: 5,
      windowSeconds: 900,
    });
    expect(limitOf(LOGIN_LIMITS, "IP")).toEqual({ keyType: "IP", limit: 5, windowSeconds: 900 });
    expect(LOGIN_LIMITS.keys).toHaveLength(2);
  });

  it("keeps the sign-up keys and limits of the architecture (A-ARCH-13)", () => {
    expect(SIGNUP_LIMITS.keys).toEqual([
      { keyType: "IP", limit: 10, windowSeconds: 3600 },
      { keyType: "EMAIL", limit: 5, windowSeconds: 3600 },
      { keyType: "USERNAME", limit: 5, windowSeconds: 3600 },
      { keyType: "GLOBAL", limit: 30, windowSeconds: 86_400 },
    ]);
  });

  it("keeps rows for 24 hours, the longest window (AC-17)", () => {
    expect(ATTEMPT_RETENTION_SECONDS).toBe(86_400);
    const windows = [...LOGIN_LIMITS.keys, ...SIGNUP_LIMITS.keys].map((key) => key.windowSeconds);
    expect(Math.max(...windows)).toBeLessThanOrEqual(ATTEMPT_RETENTION_SECONDS);
  });
});
