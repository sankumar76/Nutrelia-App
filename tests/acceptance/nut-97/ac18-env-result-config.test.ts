import { describe, expect, it } from "vitest";
import {
  LOGIN_LIMITS,
  RETRY_AFTER_SECONDS,
  SIGNUP_LIMITS,
  ATTEMPT_RETENTION_SECONDS,
} from "../../../src/config/rate-limits";
import { AppError, ERROR_CODES, httpStatusFor, type ErrorCode } from "../../../src/lib/errors";
import { fail, failFromError } from "../../../src/lib/result";
import {
  APP_ENVS,
  EnvValidationError,
  isHostedEnv,
  MIN_AUTH_SECRET_LENGTH,
  parseEnv,
} from "../../../src/server/config/env-schema";
import type { LogFields } from "../../../src/server/log/log-event";
import { QA_OTHER_HMAC_SECRET } from "../../support/qa-hmac-secret";
import {
  TEST_AUTH_SECRET,
  TEST_DEV_PAGES_KEY,
  TEST_RATE_LIMIT_SECRET,
} from "../../support/auth-secret";

// QA acceptance, NUT-97 AC-18: (b) the environment contract, (c) `fail` / `AppError` details object,
// (d) the constants, and AC-8 `LogFields` pin. Written from the AC text as independent copies of the
// developer's cases (docs/07-qa/NUT-97-test-cases.md AC18-04..07, 11, 12, 13 (type), 15, 17 (shape), 18 (a)).

const BASE = {
  EMAIL_TRANSPORT: "outbox",
  DATABASE_URL: "postgresql://user:pw@localhost:5432/db",
  DATABASE_URL_UNPOOLED: "postgresql://user:pw@localhost:5432/db",
  BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
  RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
  // Required on the preview since NUT-98 AC-6; ignored by the other environments.
  DEV_PAGES_KEY: TEST_DEV_PAGES_KEY,
} as const;

function source(
  appEnv: string,
  overrides: Record<string, string | undefined> = {},
): Record<string, string | undefined> {
  return { ...BASE, APP_ENV: appEnv, ...overrides };
}

function failure(run: () => unknown): EnvValidationError {
  try {
    run();
  } catch (error) {
    if (error instanceof EnvValidationError) return error;
    throw error;
  }
  throw new Error("expected the environment to be refused");
}

describe("AC18-04 RATE_LIMIT_HMAC_SECRET is required on every APP_ENV", () => {
  it.each(APP_ENVS)(
    "%s: the base environment is valid, and the secret is part of the result",
    (appEnv) => {
      expect(parseEnv(source(appEnv)).RATE_LIMIT_HMAC_SECRET).toBe(TEST_RATE_LIMIT_SECRET);
    },
  );
  it.each(APP_ENVS)("%s: missing is refused and the message names the variable", (appEnv) => {
    const error = failure(() => parseEnv(source(appEnv, { RATE_LIMIT_HMAC_SECRET: undefined })));
    expect(error.variables).toContain("RATE_LIMIT_HMAC_SECRET");
    expect(error.message).toContain("RATE_LIMIT_HMAC_SECRET (missing)");
  });
  it.each(APP_ENVS)("%s: an empty string is refused as missing", (appEnv) => {
    const error = failure(() => parseEnv(source(appEnv, { RATE_LIMIT_HMAC_SECRET: "" })));
    expect(error.variables).toContain("RATE_LIMIT_HMAC_SECRET");
  });
});

describe("AC12-05 an unknown APP_ENV is refused, never treated as hosted-off", () => {
  it.each(["production", "staging", "Preview", ""])("%j", (appEnv) => {
    expect(failure(() => parseEnv(source(appEnv))).variables).toContain("APP_ENV");
  });
});

describe("QLT-04 every environment is classified, and only local and ci are not hosted", () => {
  it.each(APP_ENVS)("%s", (appEnv) => {
    expect(isHostedEnv(appEnv)).toBe(appEnv !== "local" && appEnv !== "ci");
  });
});

describe("AC18-05 length boundary (MIN_AUTH_SECRET_LENGTH)", () => {
  it("the minimum is 32", () => {
    expect(MIN_AUTH_SECRET_LENGTH).toBe(32);
  });
  it.each([
    [31, false],
    [32, true],
    [33, true],
    [64, true],
  ])("%i characters accepted: %s", (length, accepted) => {
    // 8 different characters, so the length alone decides (SEC-02 refuses a repeated single one);
    // low entropy on purpose, so the secret scanner does not read it as a key.
    const secret = "abcdefgh".repeat(8).slice(0, length);
    const run = (): unknown => parseEnv(source("ci", { RATE_LIMIT_HMAC_SECRET: secret }));
    if (accepted) expect(run).not.toThrow();
    else expect(failure(run).message).toContain("RATE_LIMIT_HMAC_SECRET (invalid)");
  });
  it("32 spaces: blank is missing for the other secrets only if listed; recorded as the same as BETTER_AUTH_SECRET", () => {
    const attempt = (name: "RATE_LIMIT_HMAC_SECRET" | "BETTER_AUTH_SECRET"): boolean => {
      try {
        parseEnv(source("ci", { [name]: " ".repeat(32) }));
        return true;
      } catch {
        return false;
      }
    };
    expect(attempt("RATE_LIMIT_HMAC_SECRET")).toBe(attempt("BETTER_AUTH_SECRET"));
  });
});

describe("AC18-06 key separation: equal values are refused, and no value is ever echoed", () => {
  const SHARED = "shared-value-for-both-secrets-0123456789";
  it("names both variables and neither value", () => {
    const error = failure(() =>
      parseEnv(source("ci", { BETTER_AUTH_SECRET: SHARED, RATE_LIMIT_HMAC_SECRET: SHARED })),
    );
    expect(error.variables).toEqual(
      expect.arrayContaining(["BETTER_AUTH_SECRET", "RATE_LIMIT_HMAC_SECRET"]),
    );
    expect(error.message).toContain("BETTER_AUTH_SECRET");
    expect(error.message).toContain("RATE_LIMIT_HMAC_SECRET");
    for (const text of [
      error.message,
      String(error),
      JSON.stringify(error),
      error.stack ?? "",
      JSON.stringify(error.variables),
    ]) {
      expect(text).not.toContain(SHARED);
    }
  });
  it("a trailing-character difference is accepted", () => {
    expect(() =>
      parseEnv(source("ci", { BETTER_AUTH_SECRET: SHARED, RATE_LIMIT_HMAC_SECRET: `${SHARED}x` })),
    ).not.toThrow();
    expect(() =>
      parseEnv(
        source("ci", {
          BETTER_AUTH_SECRET: QA_OTHER_HMAC_SECRET,
          RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
        }),
      ),
    ).not.toThrow();
  });
  it("the labelled test constants are different from each other and long enough", () => {
    expect(TEST_AUTH_SECRET).not.toBe(TEST_RATE_LIMIT_SECRET);
    expect(QA_OTHER_HMAC_SECRET).not.toBe(TEST_RATE_LIMIT_SECRET);
    expect(QA_OTHER_HMAC_SECRET).not.toBe(TEST_AUTH_SECRET);
    expect(QA_OTHER_HMAC_SECRET.length).toBeGreaterThanOrEqual(MIN_AUTH_SECRET_LENGTH);
  });
});

describe("AC18-07 undefined must not equal undefined", () => {
  it("both missing: each reports its own missing error and no equality note", () => {
    const error = failure(() =>
      parseEnv(source("ci", { BETTER_AUTH_SECRET: undefined, RATE_LIMIT_HMAC_SECRET: undefined })),
    );
    expect(error.message).toContain("BETTER_AUTH_SECRET (missing)");
    expect(error.message).toContain("RATE_LIMIT_HMAC_SECRET (missing)");
    expect(error.message).not.toMatch(/must not equal/i);
  });
  it("only BETTER_AUTH_SECRET missing: one error for it, no throw other than the validation error", () => {
    const error = failure(() => parseEnv(source("ci", { BETTER_AUTH_SECRET: undefined })));
    expect(error.variables).toEqual(["BETTER_AUTH_SECRET"]);
    expect(error.message).not.toMatch(/must not equal/i);
  });
  it("only RATE_LIMIT_HMAC_SECRET missing: one error for it", () => {
    const error = failure(() => parseEnv(source("ci", { RATE_LIMIT_HMAC_SECRET: undefined })));
    expect(error.variables).toEqual(["RATE_LIMIT_HMAC_SECRET"]);
  });
});

describe("AC18-11 fail(code, message, details) builds exactly the documented shape", () => {
  const keys = (value: unknown): string[] => Object.keys((value as { error: object }).error).sort();
  it("no details: exactly code and message", () => {
    expect(fail("INTERNAL", "m")).toEqual({ ok: false, error: { code: "INTERNAL", message: "m" } });
    expect(keys(fail("INTERNAL", "m"))).toEqual(["code", "message"]);
    expect(keys(fail("INTERNAL", "m", {}))).toEqual(["code", "message"]);
  });
  it("each detail alone, and all together", () => {
    expect(keys(fail("VALIDATION", "m", { fieldErrors: { a: ["x"] } }))).toEqual([
      "code",
      "fieldErrors",
      "message",
    ]);
    expect(keys(fail("RATE_LIMITED", "m", { retryAfter: 900 }))).toEqual([
      "code",
      "message",
      "retryAfter",
    ]);
    expect(keys(fail("INTERNAL", "m", { requestId: "r1" }))).toEqual([
      "code",
      "message",
      "requestId",
    ]);
    expect(
      keys(fail("VALIDATION", "m", { fieldErrors: { a: ["x"] }, retryAfter: 1, requestId: "r" })),
    ).toEqual(["code", "fieldErrors", "message", "requestId", "retryAfter"]);
  });
  it("an undefined detail leaves the key out, so the JSON has no `undefined` or null entries", () => {
    // exactOptionalPropertyTypes forbids an explicit undefined at compile time; a JS caller can still send it.
    const result = fail("INTERNAL", "m", { fieldErrors: undefined } as never);
    expect(keys(result)).toEqual(["code", "message"]);
    expect(JSON.parse(JSON.stringify(result))).toEqual(result);
  });
  it("the old positional shape no longer type-checks", () => {
    // The directive below is itself the assertion: `tsc --noEmit` fails if the call compiles.
    // @ts-expect-error a bare field map is not an ErrorDetails object
    const legacy = fail("VALIDATION", "m", { email: ["bad"] });
    // At run time the bare map is ignored, never mistaken for a detail.
    expect(Object.keys(legacy.ok ? {} : legacy.error).sort()).toEqual(["code", "message"]);
  });
});

describe("AC18-12 AppError and failFromError pass details through", () => {
  it("AppError exposes fieldErrors, retryAfter and requestId from its third argument", () => {
    const error = new AppError("RATE_LIMITED", "m", {
      retryAfter: 3600,
      requestId: "r",
      fieldErrors: { a: ["x"] },
    });
    expect(error.retryAfter).toBe(3600);
    expect(error.requestId).toBe("r");
    expect(error.fieldErrors).toEqual({ a: ["x"] });
    expect(new AppError("INTERNAL", "m").retryAfter).toBeUndefined();
  });
  it("failFromError copies exactly the details that are set", () => {
    const result = failFromError(new AppError("RATE_LIMITED", "m", { retryAfter: 900 }));
    expect(result).toEqual({
      ok: false,
      error: { code: "RATE_LIMITED", message: "m", retryAfter: 900 },
    });
    expect(Object.keys(result.ok ? {} : result.error).sort()).toEqual([
      "code",
      "message",
      "retryAfter",
    ]);
    expect(failFromError(new AppError("NOT_FOUND", "m"))).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", message: "m" },
    });
  });
  it("a JSON round trip of every shape is stable", () => {
    for (const result of [
      fail("INTERNAL", "m"),
      fail("RATE_LIMITED", "m", { retryAfter: 900 }),
      fail("VALIDATION", "m", { fieldErrors: { a: ["x", "y"] } }),
    ]) {
      expect(JSON.parse(JSON.stringify(result))).toEqual(result);
    }
  });
});

describe("AC18-15 the constants", () => {
  it("retryAfter per action is the window length, in whole positive seconds", () => {
    expect(RETRY_AFTER_SECONDS.LOGIN).toBe(900);
    expect(RETRY_AFTER_SECONDS.SIGNUP).toBe(3600);
    for (const value of Object.values(RETRY_AFTER_SECONDS)) {
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThan(0);
    }
    expect(LOGIN_LIMITS.retryAfter).toBe(RETRY_AFTER_SECONDS.LOGIN);
    expect(SIGNUP_LIMITS.retryAfter).toBe(RETRY_AFTER_SECONDS.SIGNUP);
  });
  it("the limits are the ones the ACs state", () => {
    const login = Object.fromEntries(LOGIN_LIMITS.keys.map((rule) => [rule.keyType, rule]));
    expect(login["ACCOUNT"]).toMatchObject({ limit: 5, windowSeconds: 900, counts: "failures" });
    expect(login["IP"]).toMatchObject({ limit: 5, windowSeconds: 900, counts: "failures" });
    expect(LOGIN_LIMITS.keys).toHaveLength(2);
    const signup = Object.fromEntries(SIGNUP_LIMITS.keys.map((rule) => [rule.keyType, rule]));
    expect(signup["IP"]).toMatchObject({ limit: 10, windowSeconds: 3600, counts: "all" });
    expect(signup["EMAIL"]).toMatchObject({ limit: 5, windowSeconds: 3600, counts: "all" });
    expect(signup["USERNAME"]).toMatchObject({ limit: 5, windowSeconds: 3600, counts: "all" });
    expect(signup["GLOBAL"]).toMatchObject({
      limit: 30,
      windowSeconds: 86_400,
      counts: "successes",
    });
    expect(SIGNUP_LIMITS.keys).toHaveLength(4);
    expect(ATTEMPT_RETENTION_SECONDS).toBe(86_400);
  });
});

describe("AC18-18 (a) RATE_LIMITED is 429 in errors.ts only", () => {
  it("maps to 429, and no other code does", () => {
    expect(httpStatusFor("RATE_LIMITED")).toBe(429);
    for (const code of ERROR_CODES as readonly ErrorCode[]) {
      if (code !== "RATE_LIMITED") expect(httpStatusFor(code)).not.toBe(429);
    }
  });
});

describe("AC8-05 LogFields", () => {
  it("key_type is the enum union, never free text", () => {
    const allowed: LogFields[] = (["ACCOUNT", "EMAIL", "USERNAME", "IP", "GLOBAL"] as const).map(
      (key_type) => ({ key_type }),
    );
    expect(allowed).toHaveLength(5);
    // @ts-expect-error "x" is not a key type
    const rejected: LogFields = { key_type: "x" };
    expect(rejected).toBeDefined();
  });
});
