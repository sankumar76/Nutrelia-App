import type * as SentryModule from "@sentry/nextjs";
import { afterAll, describe, expect, it, vi } from "vitest";
import { PLACEHOLDERS, SHA, SYNTHETIC_DSN } from "../../support/nut-116-placeholders";
import {
  items,
  recorder,
  reportHostileFailures,
  serveTwoRequests,
  setEnvironment,
} from "../../support/nut-116-sentry-harness";

// QA for NUT-116 R1 (architecture v1.0.27, AC-5): with a release known through a commit variable the developer's test never cleared, the
// project's real init sends no `session` and no `sessions` item, with hostile errors and with served
// requests, and every envelope it does send is free of the placeholders. The control that proves the
// probe can see sessions is ac5-sessions-control.test.ts. A file of its own: the SDK sets its
// integrations up once per process.

vi.mock("@sentry/nextjs", async (importOriginal) => {
  const actual = await importOriginal<typeof SentryModule>();
  const { initWithStubTransport } = await import("../../support/nut-116-sentry-harness");
  return { ...actual, init: initWithStubTransport(actual.init) };
});
const Sentry = await import("@sentry/nextjs");

afterAll(async () => {
  await Sentry.close();
  vi.unstubAllEnvs();
});

describe("QA-5.2gitcommit the project's init with GIT_COMMIT set", () => {
  it("sends only event items: no session, no sessions, no placeholder", async () => {
    setEnvironment({ GIT_COMMIT: SHA });
    vi.stubEnv("SENTRY_DSN", SYNTHETIC_DSN);
    vi.resetModules();
    await import("@/sentry.server.config");
    expect(Sentry.getClient()?.getOptions().release, "the release the SDK found").toBe(SHA);

    await reportHostileFailures(Sentry);
    await serveTwoRequests(Sentry);
    await Sentry.close(2000);

    const all = items();
    expect(all.filter((entry) => entry.type === "event").length).toBeGreaterThanOrEqual(5);
    expect(all.map((entry) => entry.type).filter((type) => type !== "event")).toEqual([]);
    const text = JSON.stringify(recorder().envelopes);
    for (const placeholder of [...PLACEHOLDERS, "127.0.0.1"])
      expect(text).not.toContain(placeholder);
  });
});
