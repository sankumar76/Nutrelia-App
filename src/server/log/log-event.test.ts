import { afterEach, describe, expect, it, vi } from "vitest";
import { logError, logInfo, logWarn, type LogFields } from "./log-event";
import { runWithRequestId } from "./request-context";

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
    // At run time each call still writes a line, and the line holds none of the refused values.
    expect(lines).toHaveLength(9);
    for (const forbidden of [
      "user@example.test",
      "Placeholder Name",
      "2000-01-01",
      "placeholder",
      "boom",
    ]) {
      expect(lines.join("\n")).not.toContain(forbidden);
    }
    expect(lines.join("\n")).not.toContain("forged-request-id");
  });

  it("writes one JSON object per line even when a reason holds a line break", () => {
    const lines = captured();
    logError("test.newline", { reason: "first\nsecond" });
    expect(lines[0]).not.toContain("\n");
    expect(JSON.parse(lines[0] ?? "")).toMatchObject({ reason: "first\nsecond" });
  });

  // QLT-04: the compiler checks fresh object literals only, so the filter is also at run time. Each
  // shape below compiles, or is a cast, and reaches `line()` with a key that is not on the list.
  describe("run-time filter (AC-2)", () => {
    const smuggled = { email: "user@example.test", name: "Placeholder Name", body: "{}" };

    it("drops unlisted keys that arrive through a variable", () => {
      const lines = captured();
      const fields = { code: "X", ...smuggled };
      logError("test.e", fields);
      expect(JSON.parse(lines[0] ?? "")).toEqual({ level: "error", event: "test.e", code: "X" });
    });

    it("drops unlisted keys that arrive through a spread, as in { code, ...error.meta }", () => {
      const lines = captured();
      const meta: Record<string, unknown> = { target: ["email"], email: "user@example.test" };
      logWarn("test.e", { code: "P2002", ...meta });
      expect(JSON.parse(lines[0] ?? "")).toEqual({ level: "warn", event: "test.e", code: "P2002" });
    });

    it("cannot be made to overwrite the event, the level or the request ID", () => {
      const lines = captured();
      const forged = {
        code: "X",
        email: "user@example.test",
        event: "forged",
        level: "info",
        requestId: "forged-request-id",
      } as unknown as LogFields;
      logError("test.e", forged);
      logInfo("test.e", forged);
      expect(JSON.parse(lines[0] ?? "")).toEqual({ level: "error", event: "test.e", code: "X" });
      expect(JSON.parse(lines[1] ?? "")).toEqual({ level: "info", event: "test.e", code: "X" });
    });

    it("keeps every listed field, and drops undefined ones", () => {
      const lines = captured();
      logError("test.e", { ...ALLOWED });
      logError("test.e", { code: "X" });
      expect(JSON.parse(lines[0] ?? "")).toEqual({ level: "error", event: "test.e", ...ALLOWED });
      expect(lines[1]).toBe('{"level":"error","event":"test.e","code":"X"}');
    });

    it("puts the real request ID, never a forged one, on a line written inside a request", () => {
      const lines = captured();
      const forged = { requestId: "forged-request-id" } as unknown as LogFields;
      runWithRequestId("real-request-0001", () => {
        logError("test.e", forged);
      });
      expect(JSON.parse(lines[0] ?? "")).toEqual({
        level: "error",
        event: "test.e",
        requestId: "real-request-0001",
      });
    });
  });
});
