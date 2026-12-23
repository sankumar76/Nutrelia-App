import type * as SentryModule from "@sentry/nextjs";
import { afterAll, describe, expect, it, vi } from "vitest";
import { SYNTHETIC_DSN } from "../../support/nut-116-placeholders";
import { items, recorder, setEnvironment } from "../../support/nut-116-sentry-harness";

// QA CHARACTERISATION for NUT-116 AC-6 (architecture v1.0.27 R2, PO text 15607): tracing has no
// code-level off switch, so the S6 refusal is its only control. With the environment check BYPASSED
// (the project's own options passed to `init` directly) and SENTRY_TRACES_SAMPLE_RATE=1, a span DOES
// leave (an item of type `span`, or `transaction` with a static lifecycle). This test records that residual risk; if a later change closes it, this is the test to update.
// spotlight and debug are still false under the same bypass.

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

describe("QA-6.5 the S6 refusal is tracing's only control (characterisation)", () => {
  it("a bypassed init with SENTRY_TRACES_SAMPLE_RATE=1 sends a span, and spotlight and debug stay false", async () => {
    setEnvironment({});
    vi.stubEnv("SENTRY_DSN", SYNTHETIC_DSN);
    vi.stubEnv("SENTRY_TRACES_SAMPLE_RATE", undefined);
    vi.resetModules();
    await import("@/sentry.server.config");
    const options = recorder().optionsSeen[0] as Parameters<typeof Sentry.init>[0];
    await Sentry.close(2000);
    recorder().envelopes.length = 0;

    vi.stubEnv("SENTRY_TRACES_SAMPLE_RATE", "1");
    vi.stubEnv("SENTRY_SPOTLIGHT", "true");
    vi.stubEnv("SENTRY_DEBUG", "true");
    Sentry.init(options);
    Sentry.startSpan({ name: "qa116-span" }, () => undefined);
    await Sentry.flush(3000);
    await Sentry.close(2000);

    // SDK 11 streams spans by default (item type "span"); a static lifecycle would send "transaction".
    const traced = items().filter((entry) => entry.type === "span" || entry.type === "transaction");
    expect(traced.length, "span or transaction items sent with the variable set").toBeGreaterThan(
      0,
    );
    expect((options as { spotlight?: unknown }).spotlight).toBe(false);
    expect(options.debug).toBe(false);
  });
});
