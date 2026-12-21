import type * as SentryModule from "@sentry/nextjs";
import { afterAll, describe, expect, it, vi } from "vitest";
import { SYNTHETIC_DSN } from "../../support/nut-116-placeholders";
import { items, setEnvironment } from "../../support/nut-116-sentry-harness";

// QA for NUT-116 AC-4 and AC-6: with no S6 variable set, the project's real init sends no span and no
// transaction, even when code asks for one. Its pair is ac6-tracing-bypass.test.ts. A file of its own:
// the SDK sets tracing up once per process.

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

describe("QA-6.4 no S6 variable: no span, no transaction", () => {
  it("startSpan produces nothing the SDK sends", async () => {
    setEnvironment({});
    vi.stubEnv("SENTRY_DSN", SYNTHETIC_DSN);
    vi.stubEnv("SENTRY_TRACES_SAMPLE_RATE", undefined);
    vi.resetModules();
    await import("@/sentry.server.config");
    expect(Sentry.getClient()).toBeDefined();
    Sentry.startSpan({ name: "qa116-span" }, () => undefined);
    await Sentry.flush(3000);
    await Sentry.close(2000);
    expect(items().map((entry) => entry.type)).toEqual([]);
  });
});
