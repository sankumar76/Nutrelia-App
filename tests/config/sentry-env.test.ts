import { describe, expect, it } from "vitest";
import { TEST_AUTH_SECRET, TEST_RATE_LIMIT_SECRET } from "../support/auth-secret";
import { EnvValidationError, parseEnv } from "../../src/server/config/env";
import { forbiddenSentryVariables, SENTRY_DSN_NAME } from "../../src/server/config/sentry-env";

// NUT-116 AC-6 (architecture section 8, S6): the environment cannot widen the Sentry contract.

const SENTINEL = "SENTINEL_SECRET_7f3a9c";
/** A synthetic project address on a reserved test domain; no real DSN anywhere (D-005). */
const TEST_DSN = "https://publickey@o0.ingest.example.test/1";

const valid = {
  APP_ENV: "local",
  EMAIL_TRANSPORT: "outbox",
  DATABASE_URL: "postgresql://user:password@localhost:5432/app",
  DATABASE_URL_UNPOOLED: "postgresql://user:password@localhost:5432/app",
  BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
  RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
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

describe("forbiddenSentryVariables (AC-6)", () => {
  it("accepts an environment with no Sentry names, and SENTRY_DSN alone", () => {
    expect(forbiddenSentryVariables({ APP_ENV: "local" })).toEqual([]);
    expect(forbiddenSentryVariables({ [SENTRY_DSN_NAME]: TEST_DSN })).toEqual([]);
  });

  it.each([
    "SENTRY_TRACES_SAMPLE_RATE",
    "SENTRY_TRACE_LIFECYCLE",
    "SENTRY_SPOTLIGHT",
    "SENTRY_DEBUG",
    "SENTRY_ENVIRONMENT",
    "SENTRY_RELEASE",
    "SENTRY_NAME",
    "SENTRY_TRACE",
    "SENTRY_BAGGAGE",
    "SENTRY_USE_ENVIRONMENT",
    "SENTRY_AUTH_TOKEN",
    "NEXT_PUBLIC_SENTRY_DSN",
    "NEXT_PUBLIC_SENTRY_ENVIRONMENT",
  ])("refuses %s", (name) => {
    expect(forbiddenSentryVariables({ [name]: "1" })).toEqual([name]);
  });

  it("refuses an empty value, because the name alone widens nothing but is still unknown", () => {
    expect(forbiddenSentryVariables({ SENTRY_SPOTLIGHT: "" })).toEqual(["SENTRY_SPOTLIGHT"]);
  });

  it.each(["sentry_spotlight", "Sentry_Debug", "next_public_sentry_dsn", "Next_Public_Sentry_X"])(
    "compares the prefix case-insensitively: refuses %s",
    (name) => {
      expect(forbiddenSentryVariables({ [name]: "1" })).toEqual([name]);
    },
  );

  it("allows only the exact upper-case name SENTRY_DSN", () => {
    expect(forbiddenSentryVariables({ sentry_dsn: TEST_DSN })).toEqual(["sentry_dsn"]);
    expect(forbiddenSentryVariables({ Sentry_Dsn: TEST_DSN })).toEqual(["Sentry_Dsn"]);
    expect(forbiddenSentryVariables({ SENTRY_DSN_EXTRA: TEST_DSN })).toEqual(["SENTRY_DSN_EXTRA"]);
  });

  it("ignores names that only contain the text, and an absent (undefined) variable", () => {
    expect(
      forbiddenSentryVariables({ MY_SENTRY_DEBUG: "1", SENTRYX: "1", SENTRY_DEBUG: undefined }),
    ).toEqual([]);
  });

  it("lists each name once, sorted", () => {
    expect(
      forbiddenSentryVariables({
        SENTRY_SPOTLIGHT: "1",
        NEXT_PUBLIC_SENTRY_DSN: "x",
        SENTRY_DEBUG: "1",
      }),
    ).toEqual(["NEXT_PUBLIC_SENTRY_DSN", "SENTRY_DEBUG", "SENTRY_SPOTLIGHT"]);
  });

  it("never prints a name that holds control characters", () => {
    const names = forbiddenSentryVariables({ "SENTRY_X\nlevel=info": "1" });
    expect(names).toHaveLength(1);
    expect(names[0]).not.toMatch(/[\r\n]/);
  });
});

describe("parseEnv: S6 refusal (AC-6)", () => {
  it("accepts a valid environment with SENTRY_DSN alone and returns it", () => {
    expect(parseEnv({ ...valid, SENTRY_DSN: TEST_DSN }).SENTRY_DSN).toBe(TEST_DSN);
  });

  it("accepts a valid environment with no SENTRY_DSN: there is simply no init", () => {
    expect(parseEnv(valid).SENTRY_DSN).toBeUndefined();
  });

  it("treats an empty SENTRY_DSN as absent, like every other empty variable", () => {
    expect(parseEnv({ ...valid, SENTRY_DSN: "" }).SENTRY_DSN).toBeUndefined();
  });

  it.each([
    ["an S6 name", { SENTRY_TRACES_SAMPLE_RATE: "1" }, "SENTRY_TRACES_SAMPLE_RATE"],
    ["an empty value", { SENTRY_SPOTLIGHT: "" }, "SENTRY_SPOTLIGHT"],
    ["a lower-case name", { sentry_debug: "true" }, "sentry_debug"],
    ["a public-prefixed name", { NEXT_PUBLIC_SENTRY_DSN: "x" }, "NEXT_PUBLIC_SENTRY_DSN"],
  ])("refuses %s with an EnvValidationError that names the variable", (_label, extra, name) => {
    const error = failureOf({ ...valid, ...extra });
    expect(error.variables).toEqual([name]);
    expect(error.message).toContain(name);
  });

  it("refuses even when SENTRY_DSN is present too, and when other variables are missing", () => {
    expect(
      failureOf({ ...valid, SENTRY_DSN: TEST_DSN, SENTRY_SPOTLIGHT: "true" }).variables,
    ).toEqual(["SENTRY_SPOTLIGHT"]);
    expect(failureOf({ SENTRY_TRACES_SAMPLE_RATE: "1" }).variables).toEqual([
      "SENTRY_TRACES_SAMPLE_RATE",
    ]);
  });

  it("never prints the value of a refused variable or of SENTRY_DSN", () => {
    const error = failureOf({
      ...valid,
      SENTRY_DSN: `https://${SENTINEL}@o0.ingest.example.test/1`,
      SENTRY_RELEASE: SENTINEL,
    });
    expect(error.message).not.toContain(SENTINEL);
    expect(JSON.stringify(error.variables)).not.toContain(SENTINEL);
  });

  it.each(["http://publickey@o0.ingest.example.test/1", "not a url", "o0.ingest.example.test"])(
    "refuses a SENTRY_DSN that is not an https URL, without echoing it: %s",
    (dsn) => {
      const error = failureOf({ ...valid, SENTRY_DSN: dsn });
      expect(error.variables).toEqual(["SENTRY_DSN"]);
      expect(error.message).not.toContain("publickey");
    },
  );
});
