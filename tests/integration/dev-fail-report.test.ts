import type * as SentryModule from "@sentry/nextjs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { asArray, asRecord } from "../support/files";
import { SHA, SYNTHETIC_DSN } from "../support/nut-116-placeholders";
import { items, setEnvironment } from "../support/nut-116-sentry-harness";

// NUT-153 AC-7 (#45): the deliberate failure of `/dev/fail` reaches Sentry through `onRequestError`,
// and its log line carries the request ID. The project's real boot path and `init` options run with
// a stub transport, so nothing leaves the machine.

vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));
vi.mock("@sentry/nextjs", async (original) => {
  const actual = await original<typeof SentryModule>();
  const { initWithStubTransport } = await import("../support/nut-116-sentry-harness");
  return { ...actual, init: initWithStubTransport(actual.init) };
});

const REQUEST_ID = "qa-dev-fail-request-0001";
const lines: string[] = [];

beforeAll(() => {
  setEnvironment({ VERCEL_GIT_COMMIT_SHA: SHA });
  vi.stubEnv("SENTRY_DSN", SYNTHETIC_DSN);
  vi.spyOn(console, "error").mockImplementation((line: unknown) => {
    lines.push(String(line));
  });
});

afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("/dev/fail report (AC-7)", () => {
  it("sends DEV_FAIL_PROBE to Sentry through onRequestError and logs the request ID", async () => {
    const Sentry = await import("@sentry/nextjs");
    const { register, onRequestError } = await import("../../src/instrumentation");
    await register();
    const { default: DevFailPage } = await import("../../src/app/dev/fail/page");
    const failure: unknown = await DevFailPage().catch((error: unknown) => error);

    await onRequestError(
      failure,
      { path: "/dev/fail", method: "GET", headers: { "x-request-id": REQUEST_ID } },
      { routerKind: "App Router", routePath: "/dev/fail", routeType: "render" },
    );
    await Sentry.flush(5000);

    const events = items().filter((item) => item.type === "event");
    expect(events).toHaveLength(1);
    const values = asArray(asRecord(events[0]?.payload["exception"])["values"]).map(asRecord);
    expect(values.map((value) => value["value"])).toContain("DEV_FAIL_PROBE");
    expect(lines.map((line) => asRecord(JSON.parse(line)))).toContainEqual({
      level: "error",
      event: "request.failed",
      requestId: REQUEST_ID,
    });
  });
});
