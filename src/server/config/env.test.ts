import { describe, expect, it } from "vitest";
import { EnvValidationError, parseEnv } from "./env";

const databaseUrls = {
  DATABASE_URL: "postgresql://user:password@localhost:5432/app",
  DATABASE_URL_UNPOOLED: "postgresql://user:password@localhost:5432/app",
} as const;
const valid = { APP_ENV: "local", EMAIL_TRANSPORT: "outbox", ...databaseUrls } as const;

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
  it("accepts the required variables and ignores later-story variables", () => {
    expect(parseEnv({ ...valid, BETTER_AUTH_SECRET: "x" })).toEqual(valid);
  });

  it("accepts postgres and postgresql database URLs, including Neon-style parameters", () => {
    const env = parseEnv({
      ...valid,
      DATABASE_URL:
        "postgresql://user:pw@host-pooler.example.test/app?sslmode=require&channel_binding=require",
      DATABASE_URL_UNPOOLED: "postgres://user:p%40ss@localhost:5432/app",
    });
    expect(env.DATABASE_URL).toContain("-pooler");
    expect(env.DATABASE_URL_UNPOOLED).toBe("postgres://user:p%40ss@localhost:5432/app");
  });

  it("names every missing variable, the database URLs included (NUT-12)", () => {
    const error = failureOf({});
    expect(error.variables).toEqual([
      "APP_ENV",
      "EMAIL_TRANSPORT",
      "DATABASE_URL",
      "DATABASE_URL_UNPOOLED",
    ]);
    expect(error.message).toContain("APP_ENV (missing)");
    expect(error.message).toContain("EMAIL_TRANSPORT (missing)");
    expect(error.message).toContain("DATABASE_URL (missing)");
    expect(error.message).toContain("DATABASE_URL_UNPOOLED (missing)");
  });

  it.each(["DATABASE_URL", "DATABASE_URL_UNPOOLED"] as const)(
    "requires %s and names it when blank or whitespace-only",
    (name) => {
      expect(failureOf({ ...valid, [name]: "" }).message).toContain(`${name} (missing)`);
      expect(failureOf({ ...valid, [name]: "   " }).message).toContain(`${name} (invalid)`);
    },
  );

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
