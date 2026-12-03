import { describe, expect, it } from "vitest";
import { EnvValidationError, parseEnv } from "./env";

const valid = { APP_ENV: "local", EMAIL_TRANSPORT: "outbox" } as const;

function failureOf(source: Record<string, string | undefined>): EnvValidationError {
  try {
    parseEnv(source);
  } catch (error) {
    if (error instanceof EnvValidationError) return error;
    throw error;
  }
  throw new Error("expected parseEnv to throw");
}

describe("env (AC-6)", () => {
  it("accepts the required variables and leaves later-story variables optional", () => {
    expect(parseEnv(valid)).toEqual({ APP_ENV: "local", EMAIL_TRANSPORT: "outbox" });
  });

  it("accepts postgres database URLs", () => {
    const env = parseEnv({
      ...valid,
      DATABASE_URL: "postgresql://user:pw@localhost:5432/app",
      DATABASE_URL_UNPOOLED: "postgres://user:pw@localhost:5432/app",
    });
    expect(env.DATABASE_URL).toBe("postgresql://user:pw@localhost:5432/app");
  });

  it("names every missing variable", () => {
    const error = failureOf({});
    expect(error.variables).toEqual(["APP_ENV", "EMAIL_TRANSPORT"]);
    expect(error.message).toContain("APP_ENV (missing)");
    expect(error.message).toContain("EMAIL_TRANSPORT (missing)");
  });

  it("treats an empty string as missing", () => {
    expect(failureOf({ ...valid, APP_ENV: "" }).message).toContain("APP_ENV (missing)");
  });

  it("names a malformed variable but never prints its value", () => {
    const secretLooking = "not-a-valid-env-SECRET-VALUE-123";
    const error = failureOf({ ...valid, APP_ENV: secretLooking });
    expect(error.message).toContain("APP_ENV (invalid)");
    expect(error.message).not.toContain(secretLooking);
  });

  it("rejects a database URL that is not postgres without echoing it", () => {
    const value = "mysql://user:hunter2@host/db";
    const error = failureOf({ ...valid, DATABASE_URL: value });
    expect(error.variables).toEqual(["DATABASE_URL"]);
    expect(error.message).toContain("DATABASE_URL (invalid)");
    expect(error.message).not.toContain("hunter2");
  });
});
