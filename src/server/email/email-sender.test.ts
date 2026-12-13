import { describe, expect, it } from "vitest";
import { validateMessage } from "./email-sender";

const good = {
  to: "ana@example.test",
  subject: "Verify your email",
  text: "Open https://example.test/verify?t=1",
};

function failedFields(input: unknown): string[] {
  const result = validateMessage(input);
  if (result.ok) throw new Error("expected a validation failure");
  expect(result.error.code).toBe("VALIDATION");
  return Object.keys(result.error.fieldErrors ?? {});
}

describe("validateMessage (port validation, NUT-13 decision 4)", () => {
  it("returns the message untouched when it is valid", () => {
    const result = validateMessage({ ...good, text: "  line one\r\nline two  " });
    expect(result).toEqual({ ok: true, data: { ...good, text: "  line one\r\nline two  " } });
  });

  it.each([
    "delivered+tester1@resend.dev",
    "delivered@resend.dev",
    "bounced@resend.dev",
    "Ana.K+1@Example.test",
  ])("accepts the recipient %s", (to) => {
    expect(validateMessage({ ...good, to }).ok).toBe(true);
  });

  it.each([
    "",
    " ",
    "abc",
    "a@b",
    "a@@b.test",
    "a b@example.test",
    "a@example.test, c@example.test",
    '"X" <a@example.test>',
    "a@example.test\r\nBcc: x@example.test",
    "a@example.test\n",
    "a@example.test\u0000",
    `${"a".repeat(250)}@example.test`,
  ])("rejects the recipient %j", (to) => {
    expect(failedFields({ ...good, to })).toEqual(["to"]);
  });

  it.each([
    "",
    "   ",
    "Hello\r\nBcc: x@example.test",
    "Hello\nworld",
    "tab\there",
    "nul\u0000",
    "x".repeat(999),
  ])("rejects the subject %j", (subject) => {
    expect(failedFields({ ...good, subject })).toEqual(["subject"]);
  });

  it.each(["", "  \n ", "body\u0000"])("rejects the text %j", (text) => {
    expect(failedFields({ ...good, text })).toEqual(["text"]);
  });

  // PRF-02: the mailbox page renders every body in full, so the port caps its size.
  it("accepts a body of exactly 20,000 characters and rejects one more", () => {
    expect(validateMessage({ ...good, text: "x".repeat(20_000) }).ok).toBe(true);
    expect(failedFields({ ...good, text: "x".repeat(20_001) })).toEqual(["text"]);
  });

  it("passes an idempotency key of visible ASCII through", () => {
    const withKey = { ...good, idempotencyKey: "verify-token-7f3a" };
    expect(validateMessage(withKey)).toEqual({ ok: true, data: withKey });
  });

  it.each(["", "has space", "line\nbreak", "caf\u00e9", "k".repeat(257)])(
    "rejects the idempotency key %j",
    (idempotencyKey) => {
      expect(failedFields({ ...good, idempotencyKey })).toEqual(["idempotencyKey"]);
    },
  );

  it("accepts an idempotency key of exactly 256 characters", () => {
    expect(validateMessage({ ...good, idempotencyKey: "k".repeat(256) }).ok).toBe(true);
  });

  it("reports every bad field and never echoes a rejected value", () => {
    const result = validateMessage({ to: "SENTINEL_BAD_TO", subject: "", text: "" });
    if (result.ok) throw new Error("expected a validation failure");
    expect(Object.keys(result.error.fieldErrors ?? {})).toEqual(["to", "subject", "text"]);
    expect(JSON.stringify(result)).not.toContain("SENTINEL");
  });

  it("rejects values that are not strings at all", () => {
    expect(failedFields({ to: 1, subject: null, text: undefined })).toEqual([
      "to",
      "subject",
      "text",
    ]);
  });
});
