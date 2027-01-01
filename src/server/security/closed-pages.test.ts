import { describe, expect, it } from "vitest";
import { isBadDiaryDay, isClosedDevPage } from "./closed-pages";

// NUT-153 AC-9: which addresses the proxy answers with 404.

const env = (APP_ENV?: string, EMAIL_TRANSPORT?: string) => ({ APP_ENV, EMAIL_TRANSPORT });

describe("isClosedDevPage", () => {
  it.each(["local", "ci", "preview"])("keeps the gallery and the probe open on %s", (appEnv) => {
    expect(isClosedDevPage("/dev/components", env(appEnv))).toBe(false);
    expect(isClosedDevPage("/dev/fail", env(appEnv))).toBe(false);
  });

  it.each(["production", "staging", "", undefined])("closes all of them on %j", (appEnv) => {
    for (const path of ["/dev/components", "/dev/fail", "/dev/outbox"]) {
      expect(isClosedDevPage(path, env(appEnv, "outbox")), path).toBe(true);
    }
  });

  it.each([
    ["ci", "outbox", false],
    ["ci", "resend", true],
    ["local", "resend", true],
    ["preview", "resend", false],
    ["ci", undefined, true],
  ])("answers for the outbox on %s with transport %s: closed=%s", (appEnv, transport, closed) => {
    expect(isClosedDevPage("/dev/outbox", env(appEnv, transport))).toBe(closed);
  });

  it.each(["/dev/%6Futbox", "/dev/%66ail", "/dev/component%73"])(
    "matches the encoded spelling %s",
    (path) => {
      expect(isClosedDevPage(path, env("production"))).toBe(true);
    },
  );

  it.each(["/", "/login", "/diary/not-a-date", "/dev/does-not-exist", "/api/live"])(
    "says nothing about %s",
    (path) => {
      expect(isClosedDevPage(path, env("production"))).toBe(false);
    },
  );
});

describe("isBadDiaryDay", () => {
  it.each(["/diary/not-a-date", "/diary/2026-13-45", "/diary/2026-02-29", "/diary/2026%2D11%2D18"])(
    "is true for %s",
    (path) => {
      expect(isBadDiaryDay(path)).toBe(true);
    },
  );

  it.each(["/diary/2026-11-18", "/diary/2028-02-29", "/diary", "/diary/x/y", "/dev/fail"])(
    "is false for %s",
    (path) => {
      expect(isBadDiaryDay(path)).toBe(false);
    },
  );
});
