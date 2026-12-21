import { afterEach, describe, expect, it, vi } from "vitest";
import { logError, logInfo, logWarn, type LogFields } from "./log-event";

// NUT-116 AC-2 (T1): the logger's field set is closed. A field that is not on the allow-list does not
// compile (the `@ts-expect-error` lines are checked by `tsc --noEmit`, so a field added to
// `LogFields` by mistake turns them into errors), and every line is single-line JSON.

afterEach(() => {
  vi.restoreAllMocks();
});

function captured(): string[] {
  const lines: string[] = [];
  const sink = (value: unknown): number => lines.push(String(value));
  vi.spyOn(console, "error").mockImplementation(sink);
  vi.spyOn(console, "info").mockImplementation(sink);
  vi.spyOn(console, "warn").mockImplementation(sink);
  return lines;
}

const ALLOWED: LogFields = {
  code: "P2002",
  reason: "unexpected",
  status: 500,
  key_type: "ACCOUNT",
};

describe("the closed field set (AC-2)", () => {
  it("accepts every allow-listed field on error, info and warn lines", () => {
    const lines = captured();
    logError("test.error", ALLOWED);
    logInfo("test.info", ALLOWED);
    logWarn("test.warn", ALLOWED);

    expect(lines).toHaveLength(3);
    for (const text of lines) {
      expect(text).not.toContain("\n");
      expect(JSON.parse(text)).toMatchObject(ALLOWED);
    }
  });

  it("does not compile a field that is not on the allow-list", () => {
    const lines = captured();
    // @ts-expect-error `email` is personal data
    logError("test.pii", { email: "user@example.test" });
    // @ts-expect-error `name` is personal data
    logError("test.pii", { name: "Placeholder Name" });
    // @ts-expect-error `dateOfBirth` is personal data
    logError("test.pii", { dateOfBirth: "2000-01-01" });
    // @ts-expect-error `password` is a secret
    logWarn("test.pii", { password: "placeholder" });
    // @ts-expect-error a request body is free text
    logWarn("test.pii", { body: "{}" });
    // @ts-expect-error a search term is free text (architecture NFR-13)
    logInfo("test.pii", { q: "placeholder" });
    // @ts-expect-error an error message is free text
    logError("test.pii", { message: "boom" });
    // @ts-expect-error an error object is never a field
    logError("test.pii", { error: new Error("boom") });
    // @ts-expect-error the request ID comes from the carrier, so no caller can set or forge it
    logError("test.forged", { requestId: "forged-request-id" });
    // At run time the calls still write a line each; only the compiler refuses them.
    expect(lines).toHaveLength(9);
  });

  it("writes one JSON object per line even when a reason holds a line break", () => {
    const lines = captured();
    logError("test.newline", { reason: "first\nsecond" });
    expect(lines[0]).not.toContain("\n");
    expect(JSON.parse(lines[0] ?? "")).toMatchObject({ reason: "first\nsecond" });
  });
});
