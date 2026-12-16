import { describe, expect, it } from "vitest";
import { isValidRequestId, resolveRequestId } from "./request-id";

// NUT-116 AC-1 (architecture section 9.3 "Request ID", A-01): format and trust rules.

const VERCEL_ID = "sin1::iad1::abcde-1734350000000-0123456789ab";
const GENERATED = "generated-id-0001";
const generate = () => GENERATED;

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

describe("resolveRequestId (AC-1)", () => {
  it("uses x-vercel-id on Vercel when it is well formed", () => {
    expect(resolveRequestId({ vercelId: VERCEL_ID, onVercel: true, generate })).toBe(VERCEL_ID);
  });

  it.each([
    ["absent", null],
    ["too short", "short"],
    ["too long", "a".repeat(129)],
    ["bad characters", "abcdefgh ijkl"],
  ])("generates an ID on Vercel when x-vercel-id is %s", (_label, vercelId) => {
    expect(resolveRequestId({ vercelId, onVercel: true, generate })).toBe(GENERATED);
  });

  it("always generates off Vercel, even for a well-formed x-vercel-id", () => {
    expect(resolveRequestId({ vercelId: VERCEL_ID, onVercel: false, generate })).toBe(GENERATED);
  });

  it("generates a valid random ID by default, different each time", () => {
    const first = resolveRequestId({ vercelId: null, onVercel: false });
    const second = resolveRequestId({ vercelId: null, onVercel: false });
    expect(isValidRequestId(first)).toBe(true);
    expect(first).not.toBe(second);
  });
});
