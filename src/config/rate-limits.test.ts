import { describe, expect, it } from "vitest";
import * as rateLimits from "./rate-limits";
import {
  ATTEMPT_RETENTION_SECONDS,
  LOGIN_LIMITS,
  RETRY_AFTER_SECONDS,
  SIGNUP_LIMITS,
  VERIFY_RESEND_LIMITS,
  type ActionLimits,
} from "./rate-limits";

/** Every exported `ActionLimits`, so a new action is covered without being listed here. */
const actionLimits = Object.entries(rateLimits as Record<string, unknown>).filter(
  (entry): entry is [string, ActionLimits] =>
    typeof entry[1] === "object" && entry[1] !== null && "keys" in entry[1],
);

function limitOf(action: ActionLimits, keyType: string) {
  return action.keys.find((key) => key.keyType === keyType);
}

describe("rate limits (NUT-97 AC-9 to AC-12, AC-18 d)", () => {
  it("fixes retryAfter per action as a positive whole number", () => {
    expect(RETRY_AFTER_SECONDS).toEqual({ LOGIN: 900, SIGNUP: 3600, VERIFY_RESEND: 60 });
    expect(LOGIN_LIMITS.retryAfter).toBe(900);
    expect(SIGNUP_LIMITS.retryAfter).toBe(3600);
    for (const value of Object.values(RETRY_AFTER_SECONDS)) {
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThan(0);
    }
  });

  it("counts failures for log-in, every attempt for the sign-up identifiers, successes for GLOBAL", () => {
    expect(LOGIN_LIMITS.keys.map((key) => key.counts)).toEqual(["failures", "failures"]);
    expect(SIGNUP_LIMITS.keys.map((key) => [key.keyType, key.counts])).toEqual([
      ["IP", "all"],
      ["EMAIL", "all"],
      ["USERNAME", "all"],
      ["GLOBAL", "successes"],
    ]);
  });

  it("allows 5 failed log-ins in 15 minutes per account and per IP (AUTH-06)", () => {
    expect(limitOf(LOGIN_LIMITS, "ACCOUNT")).toMatchObject({ limit: 5, windowSeconds: 900 });
    expect(limitOf(LOGIN_LIMITS, "IP")).toMatchObject({ limit: 5, windowSeconds: 900 });
    expect(LOGIN_LIMITS.keys).toHaveLength(2);
  });

  it("keeps the sign-up keys and limits of the architecture (A-ARCH-13)", () => {
    expect(
      SIGNUP_LIMITS.keys.map(({ keyType, limit, windowSeconds }) => [
        keyType,
        limit,
        windowSeconds,
      ]),
    ).toEqual([
      ["IP", 10, 3600],
      ["EMAIL", 5, 3600],
      ["USERNAME", 5, 3600],
      ["GLOBAL", 30, 86_400],
    ]);
  });

  it("allows one verification link per address a minute, counting every attempt (NUT-117 AC-6)", () => {
    expect(VERIFY_RESEND_LIMITS.retryAfter).toBe(60);
    expect(VERIFY_RESEND_LIMITS.keys).toEqual([
      { keyType: "IP", limit: 5, windowSeconds: 60, counts: "all" },
      { keyType: "EMAIL", limit: 1, windowSeconds: 60, counts: "all" },
    ]);
  });

  it("keeps rows for 24 hours, the longest window (AC-17)", () => {
    expect(ATTEMPT_RETENTION_SECONDS).toBe(86_400);
    const windows = actionLimits.flatMap(([, action]) =>
      action.keys.map((key) => key.windowSeconds),
    );
    expect(Math.max(...windows)).toBeLessThanOrEqual(ATTEMPT_RETENTION_SECONDS);
  });

  // The throttle takes the first rule of a key type, so a second one would be silently ignored.
  it("has at most one rule per key type in every exported action (D-086)", () => {
    expect(actionLimits.map(([name]) => name)).toEqual(
      expect.arrayContaining(["LOGIN_LIMITS", "SIGNUP_LIMITS", "VERIFY_RESEND_LIMITS"]),
    );
    for (const [name, action] of actionLimits) {
      const types = action.keys.map((key) => key.keyType);
      expect(new Set(types).size, name).toBe(types.length);
    }
  });
});
