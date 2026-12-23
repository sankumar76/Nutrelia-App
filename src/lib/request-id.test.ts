import { describe, expect, it } from "vitest";
import { generateRequestId, isValidRequestId } from "./request-id";

// NUT-116 AC-1 (architecture section 9.3 "Request ID", A-01, v1.0.27 R4): format rule and generation.

const VERCEL_ID = "sin1::iad1::abcde-1734350000000-0123456789ab";

describe("isValidRequestId (AC-1)", () => {
  it.each([
    "12345678",
    "a".repeat(128),
    VERCEL_ID,
    "abc_DEF-123:xyz",
    "6f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f",
  ])("accepts %s", (value) => {
    expect(isValidRequestId(value)).toBe(true);
  });

  it.each([
    ["too short", "1234567"],
    ["too long", "a".repeat(129)],
    ["empty", ""],
    ["a space", "abcd efgh"],
    ["a newline", "abcdefgh\nlevel=info"],
    ["a trailing newline", "abcdefgh\n"],
    ["leading space (no trimming)", " abcdefgh"],
    ["a quote", 'abcdefg"h'],
    ["a comma", "abcdefg,h"],
    ["a non-ASCII letter", "abcdefgé"],
    ["a slash", "abcdefg/h"],
  ])("refuses %s", (_label, value) => {
    expect(isValidRequestId(value)).toBe(false);
  });

  it("refuses null and undefined", () => {
    expect(isValidRequestId(null)).toBe(false);
    expect(isValidRequestId(undefined)).toBe(false);
  });
});

describe("generateRequestId (AC-1, SEC-03)", () => {
  it("is a valid random UUID, different each time", () => {
    const first = generateRequestId();
    const second = generateRequestId();
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(isValidRequestId(first)).toBe(true);
    expect(first).not.toBe(second);
  });

  it("takes no input: no header, no environment value can set it", () => {
    expect(generateRequestId.length).toBe(0);
  });
});
