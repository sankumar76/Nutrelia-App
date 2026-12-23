import { describe, expect, it } from "vitest";
import {
  runVercelBuild,
  type BuildLog,
  type BuildStep,
  type StepExecutor,
} from "../../scripts/vercel-build";
import {
  TEST_AUTH_SECRET,
  TEST_DEV_PAGES_KEY,
  TEST_RATE_LIMIT_SECRET,
} from "../support/auth-secret";

// NUT-116 AC-6 (architecture section 8, S6): `vercel-build` refuses a SENTRY_* name other than
// SENTRY_DSN before any step runs, so the deploy fails and the previous deployment keeps serving.

const SENTINEL = "SENTINEL_SECRET_7f3a9c";
/** A synthetic project address on a reserved test domain; no real DSN anywhere (D-005). */
const TEST_DSN = "https://publickey@o0.ingest.example.test/1";
const validEnv = {
  VERCEL_ENV: "preview",
  APP_ENV: "preview",
  EMAIL_TRANSPORT: "outbox",
  DATABASE_URL: "postgresql://user:password@host-pooler.example.test/app",
  DATABASE_URL_UNPOOLED: "postgresql://user:password@host.example.test/app",
  BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
  RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
  // The preview requires the `/dev/*` key (NUT-98 C46); see C100, T9.
  DEV_PAGES_KEY: TEST_DEV_PAGES_KEY,
} as const;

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

describe("runVercelBuild: S6 environment allow-list (AC-6)", () => {
  it.each([
    ["an S6 name", { SENTRY_TRACES_SAMPLE_RATE: SENTINEL }, "SENTRY_TRACES_SAMPLE_RATE"],
    ["an empty value", { SENTRY_SPOTLIGHT: "" }, "SENTRY_SPOTLIGHT"],
    ["a lower-case name", { sentry_debug: SENTINEL }, "sentry_debug"],
  ])("%s exits 1, names the variable, never its value, and runs no step", (_label, extra, name) => {
    const { calls, messages, execute, log } = recorder();

    expect(runVercelBuild({ ...validEnv, ...extra }, execute, log)).toBe(1);

    expect(calls).toEqual([]);
    expect(messages.join(" ")).toContain(name);
    expect(messages.join(" ")).not.toContain(SENTINEL);
  });

  it("SENTRY_DSN alone is accepted and the whole chain runs", () => {
    const { calls, execute, log } = recorder();

    expect(runVercelBuild({ ...validEnv, SENTRY_DSN: TEST_DSN }, execute, log)).toBe(0);

    expect(calls).toEqual(["prisma migrate deploy", "prisma db seed", "next build"]);
  });
});
