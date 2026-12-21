import type * as SentryModule from "@sentry/nextjs";
import { afterAll, describe, expect, it, vi } from "vitest";
import {
  items,
  reportHostileFailures,
  serveTwoRequests,
  setEnvironment,
} from "../../support/nut-116-sentry-harness";
import { SHA, SYNTHETIC_DSN } from "../../support/nut-116-placeholders";

// QA CONTROL for NUT-116 R1 (architecture v1.0.27): proves that this test setup CAN see release-health
// items. An init with the SDK's default integrations and a release must send a `session` item and a
// `sessions` aggregate. Without this case, "the project sends none" (ac5-sessions-off-*.test.ts) could
// pass because the probe is blind. A file of its own: the SDK sets these integrations up once per process.

vi.mock("@sentry/nextjs", async (importOriginal) => {
  const actual = await importOriginal<typeof SentryModule>();
  const { initWithStubTransport: wrap } = await import("../../support/nut-116-sentry-harness");
  return { ...actual, init: wrap(actual.init) };
});
const Sentry = await import("@sentry/nextjs");

afterAll(async () => {
  await Sentry.close();
  vi.unstubAllEnvs();
});

describe("QA-5.2c control: the probe sees release-health items when they are on", () => {
  it("default integrations plus a release give a session and a sessions aggregate", async () => {
    setEnvironment({ VERCEL_GIT_COMMIT_SHA: SHA });
    Sentry.init({
      dsn: SYNTHETIC_DSN,
      release: SHA,
      environment: "ci",
      spotlight: false,
      debug: false,
    });
    // Reported the way Next.js reports a server error (`onRequestError`), which ends a session as crashed.
    await reportHostileFailures(Sentry);
    await serveTwoRequests(Sentry);
    await Sentry.close(2000);
    const types = new Set(items().map((entry) => entry.type));
    expect(types.has("session"), `a session item (saw: ${[...types].join(", ")})`).toBe(true);
    expect(types.has("sessions"), "a sessions aggregate").toBe(true);
  });
});
