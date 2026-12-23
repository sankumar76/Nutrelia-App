import { describe, expect, it } from "vitest";
import { EnvValidationError, parseEnv } from "@/server/config/env-schema";
import { forbiddenSentryVariables } from "@/server/config/sentry-env";
import {
  runVercelBuild,
  type BuildLog,
  type BuildStep,
  type StepExecutor,
} from "../../../scripts/vercel-build";
import {
  TEST_AUTH_SECRET,
  TEST_DEV_PAGES_KEY,
  TEST_RATE_LIMIT_SECRET,
} from "../../support/auth-secret";

// QA for NUT-116 AC-6 (the environment cannot widen the contract, architecture section 8 S6): the
// name rule from outside (spellings the developer's cases do not list), the build refusal, and the
// message rule (names, never values). The "tracing stays off when the check is bypassed" clause is
// under PO and architect ruling (#140) and is not asserted here.

const SENTINEL = "SENTINEL_SECRET_7f3a9c";
const DSN = "https://publickey@o0.ingest.example.test/1";
const VALID = {
  VERCEL_ENV: "preview",
  APP_ENV: "preview",
  EMAIL_TRANSPORT: "outbox",
  DATABASE_URL: "postgresql://user:password@host-pooler.example.test/app",
  DATABASE_URL_UNPOOLED: "postgresql://user:password@host.example.test/app",
  BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
  RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
  // The preview requires the `/dev/*` key (NUT-98 C46). Without it every case below would fail on the
  // missing key and the "bad DSN exits 1" case would pass for the wrong reason (C100, T9).
  DEV_PAGES_KEY: TEST_DEV_PAGES_KEY,
} as const;

describe("QA-6.1 which names are refused (AC-6, S6)", () => {
  it.each([
    "SENTRY_TRACES_SAMPLE_RATE",
    "SENTRY_SPOTLIGHT",
    "SENTRY_DEBUG",
    "SENTRY_ENVIRONMENT",
    "SENTRY_RELEASE",
    "SENTRY_TRACE_LIFECYCLE",
    "SENTRY_AUTH_TOKEN",
    "SENTRY_ORG",
    "SENTRY_PROJECT",
    "SENTRY_DSN_BACKUP",
    "SENTRY_DSN ",
    " SENTRY_DSN",
    "SENTRY_",
    "sentry_dsn",
    "Sentry_Dsn",
    "sEnTrY_tRaCeS_sAmPlE_rAtE",
    "NEXT_PUBLIC_SENTRY_DSN",
    "NEXT_PUBLIC_SENTRY_ENVIRONMENT",
    "next_public_sentry_dsn",
    "NEXT_PUBLIC_SENTRY_",
  ])("refuses the name %j with a harmless value and with an empty one", (name) => {
    for (const value of [SENTINEL, "", "0", "false"]) {
      // " SENTRY_DSN" starts with a space, so it does not start with the prefix: the one name below that is allowed.
      const refused = forbiddenSentryVariables({ [name]: value });
      if (name === " SENTRY_DSN") expect(refused, name).toEqual([]);
      else expect(refused.length, `${name}=${JSON.stringify(value)}`).toBe(1);
    }
  });

  it("accepts SENTRY_DSN, with any value, and names that only contain the text", () => {
    expect(forbiddenSentryVariables({ SENTRY_DSN: DSN })).toEqual([]);
    expect(forbiddenSentryVariables({ SENTRY_DSN: "" })).toEqual([]);
    for (const name of [
      "SENTRY",
      "XSENTRY_DSN",
      "MY_SENTRY_DEBUG",
      "NEXT_PUBLIC_SENTR",
      "NEXT_SENTRY_DEBUG",
      "SENTRYDSN",
    ]) {
      expect(forbiddenSentryVariables({ [name]: "1" }), name).toEqual([]);
    }
  });

  it("an absent variable (undefined) is not refused", () => {
    expect(forbiddenSentryVariables({ SENTRY_DEBUG: undefined })).toEqual([]);
  });

  it("SENTRY_DSN next to a refused name does not rescue it", () => {
    expect(forbiddenSentryVariables({ SENTRY_DSN: DSN, SENTRY_SPOTLIGHT: "true" })).toEqual([
      "SENTRY_SPOTLIGHT",
    ]);
  });
});

function recorder() {
  const calls: string[] = [];
  const messages: string[] = [];
  const execute: StepExecutor = (step: BuildStep) => {
    calls.push(step.label);
    return 0;
  };
  const log: BuildLog = {
    info: (message) => messages.push(message),
    error: (message) => messages.push(message),
  };
  return { calls, messages, execute, log };
}

describe("QA-6.2 the build refuses before any step runs (AC-6, vercel-build)", () => {
  it.each([
    ["SENTRY_TRACES_SAMPLE_RATE", SENTINEL],
    ["SENTRY_SPOTLIGHT", "true"],
    ["SENTRY_DEBUG", ""],
    ["sentry_traces_sample_rate", SENTINEL],
    ["NEXT_PUBLIC_SENTRY_DSN", SENTINEL],
    ["NEXT_PUBLIC_SENTRY_ANYTHING", ""],
  ])(
    "%s refuses the build, names the variable, never prints its value, runs no step",
    (name, value) => {
      const { calls, messages, execute, log } = recorder();
      expect(runVercelBuild({ ...VALID, [name]: value }, execute, log)).toBe(1);
      expect(calls).toEqual([]);
      const text = messages.join("\n");
      expect(text).toContain(name);
      expect(text).not.toContain(SENTINEL);
      expect(text).not.toContain("true");
    },
  );

  it("SENTRY_DSN alone lets all three steps run, in order", () => {
    const { calls, execute, log } = recorder();
    expect(runVercelBuild({ ...VALID, SENTRY_DSN: DSN }, execute, log)).toBe(0);
    expect(calls).toEqual(["prisma migrate deploy", "prisma db seed", "next build"]);
  });

  it("no SENTRY_DSN lets the build run too (no DSN means no init, not a failed build)", () => {
    const { calls, execute, log } = recorder();
    expect(runVercelBuild({ ...VALID }, execute, log)).toBe(0);
    expect(calls).toHaveLength(3);
  });

  it("an invalid DSN stops the build and the message never prints the DSN", () => {
    for (const bad of [`http://publickey@${SENTINEL}.example.test/1`, `not a url ${SENTINEL}`]) {
      const { calls, messages, execute, log } = recorder();
      expect(runVercelBuild({ ...VALID, SENTRY_DSN: bad }, execute, log)).toBe(1);
      expect(calls).toEqual([]);
      expect(messages.join("\n")).toContain("SENTRY_DSN");
      expect(messages.join("\n")).not.toContain(SENTINEL);
    }
  });
});

describe("QA-6.3 the environment check at boot reads the same rule (AC-6, parseEnv)", () => {
  it("throws an EnvValidationError that names the variable and not its value", () => {
    let thrown: unknown;
    try {
      parseEnv({
        ...VALID,
        SENTRY_TRACES_SAMPLE_RATE: SENTINEL,
        sentry_debug: SENTINEL,
      });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(EnvValidationError);
    const message = (thrown as Error).message;
    expect(message).toContain("SENTRY_TRACES_SAMPLE_RATE");
    expect(message).toContain("sentry_debug");
    expect(message).not.toContain(SENTINEL);
  });

  it("returns the DSN when it is the only SENTRY_ name, and none when it is empty or absent", () => {
    expect(parseEnv({ ...VALID, SENTRY_DSN: DSN }).SENTRY_DSN).toBe(DSN);
    expect(parseEnv({ ...VALID }).SENTRY_DSN).toBeUndefined();
    expect(parseEnv({ ...VALID, SENTRY_DSN: "" }).SENTRY_DSN).toBeUndefined();
  });
});
