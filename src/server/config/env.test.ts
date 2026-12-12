import { describe, expect, it } from "vitest";
import { TEST_AUTH_SECRET } from "../../../tests/support/auth-secret";
import { EnvValidationError, parseEnv } from "./env";

const databaseUrls = {
  DATABASE_URL: "postgresql://user:password@localhost:5432/app",
  DATABASE_URL_UNPOOLED: "postgresql://user:password@localhost:5432/app",
} as const;
const valid = {
  APP_ENV: "local",
  EMAIL_TRANSPORT: "outbox",
  ...databaseUrls,
  BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
} as const;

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
    expect(parseEnv({ ...valid, RESEND_API_KEY: "x", EMAIL_FROM: "not-an-address" })).toEqual(
      valid,
    );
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
      "BETTER_AUTH_SECRET",
    ]);
    expect(error.message).toContain("APP_ENV (missing)");
    expect(error.message).toContain("EMAIL_TRANSPORT (missing)");
    expect(error.message).toContain("DATABASE_URL (missing)");
    expect(error.message).toContain("DATABASE_URL_UNPOOLED (missing)");
    expect(error.message).toContain("BETTER_AUTH_SECRET (missing)");
  });

  it("requires BETTER_AUTH_SECRET to be at least 32 characters, without echoing it (NUT-17 AC-9)", () => {
    const short = "short-secret-VALUE-123";
    const error = failureOf({ ...valid, BETTER_AUTH_SECRET: short });
    expect(error.variables).toEqual(["BETTER_AUTH_SECRET"]);
    expect(error.message).toContain("BETTER_AUTH_SECRET (invalid)");
    expect(error.message).not.toContain(short);
    expect(
      parseEnv({ ...valid, BETTER_AUTH_SECRET: "a".repeat(32) }).BETTER_AUTH_SECRET,
    ).toHaveLength(32);
  });

  it("keeps the Vercel URL variables optional and passes them on when present", () => {
    expect(parseEnv(valid)).not.toHaveProperty("VERCEL_URL");
    expect(parseEnv({ ...valid, VERCEL_URL: "app-git-x.vercel.app" }).VERCEL_URL).toBe(
      "app-git-x.vercel.app",
    );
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
