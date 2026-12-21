import { describe, expect, it } from "vitest";
import {
  copiesToOutbox,
  isMailboxOpen,
  isResendTestSink,
  isSyntheticRecipient,
} from "./email-policy";

// The decision table of NUT-13 (AC-3, AC-4, AC-5): EMAIL_TRANSPORT x APP_ENV.
const TABLE = [
  { transport: "outbox", appEnv: "local", copy: false, open: true },
  { transport: "outbox", appEnv: "ci", copy: false, open: true },
  { transport: "outbox", appEnv: "preview", copy: false, open: true },
  { transport: "resend", appEnv: "local", copy: false, open: false },
  { transport: "resend", appEnv: "ci", copy: false, open: false },
  { transport: "resend", appEnv: "preview", copy: true, open: true },
] as const;

describe("email policy", () => {
  // SEC-01: the gate needs an allow-listed APP_ENV, so a future `production` stays closed whatever
  // the transport says. The cast stands in for a value the schema does not allow yet.
  it.each(["outbox", "resend"] as const)(
    "SEC-01 keeps the mailbox closed for an APP_ENV outside the allow-list (%s)",
    (transport) => {
      // cast: the enum has no production value yet; the case proves the gate does not rely on that.
      const appEnv = "production" as never;
      expect(isMailboxOpen({ EMAIL_TRANSPORT: transport, APP_ENV: appEnv })).toBe(false);
      expect(copiesToOutbox({ EMAIL_TRANSPORT: transport, APP_ENV: appEnv })).toBe(false);
    },
  );

  it.each(TABLE)(
    "AC-3/4/5 $transport on $appEnv: copy=$copy, mailbox open=$open",
    ({ transport, appEnv, copy, open }) => {
      expect(copiesToOutbox({ EMAIL_TRANSPORT: transport, APP_ENV: appEnv })).toBe(copy);
      expect(isMailboxOpen({ EMAIL_TRANSPORT: transport, APP_ENV: appEnv })).toBe(open);
    },
  );
});

// AC-1 (C45): the predicate that keeps real-looking addresses out of the preview. The lists below
// are the examples of the story, of architecture section 8 "Sink label rule" and of the product-owner
// rulings (comment 15534). Every row that is false is a real-looking address: it fails closed.
describe("isSyntheticRecipient (AC-1)", () => {
  it.each([
    "a@example.test",
    "A@Sub.Example.ORG",
    "delivered+t1@resend.dev",
    "n@example.com",
    "n@example.net",
    "n@example.org",
    "n@deep.sub.example.com",
    "a@x.test",
    "a@x.y.test",
    "a@x.example",
    "a@x.invalid",
    "a@x.localhost",
    "a@EXAMPLE.TEST",
    "a@x.example.test",
    "delivered@resend.dev",
    "bounced+t1@resend.dev",
    "Complained+X@Resend.DEV",
    "suppressed+a+b@resend.dev",
    "bounced+label.with.dots@resend.dev",
    "delivered++x@resend.dev",
    "delivered+a.b-c_d@resend.dev",
    "DELIVERED+X@resend.dev",
    "delivered+t1@example.test",
    "a.b+c_d-e@example.com",
    `${"a".repeat(64)}@example.com`,
  ])("AC-1 accepts %s", (address) => {
    expect(isSyntheticRecipient(address)).toBe(true);
  });

  it.each([
    "a@gmail.com",
    "a@example.co.uk",
    "a@testing.com",
    "a@resend.dev",
    "x@notexample.com",
    "a@example.com.evil.io",
    "a@example.test.",
    "a@example.com.",
    "a@x.invalid.",
    "delivered@resend.dev.",
    "a@example.com.au",
    "a@example.de",
    "a@myexample.org",
    "a@example-com.net",
    "a@example.comm",
    "a@x.tests",
    "a@x.test.com",
    "a@x.localhost.com",
    "a@test.com",
    "a@.example.com",
    "a@example..com",
    "a@.test",
    "info@resend.dev",
    "delivered2@resend.dev",
    "xdelivered@resend.dev",
    "delivered.x@resend.dev",
    "delivered@sub.resend.dev",
    "delivered@myresend.dev",
    "delivered@resend.dev.evil.io",
    "delivered@resend.devx",
    "+delivered@resend.dev",
    "delivered@+resend.dev",
  ])("AC-1 refuses the real-looking address %s", (address) => {
    expect(isSyntheticRecipient(address)).toBe(false);
  });

  it.each(["a@test", "a@example", "a@invalid", "a@localhost", "a@test.", "a@localhost."])(
    "AC-1 refuses the bare reserved name %s: the domain must be under the reserved TLD (QA-OQ-4 a)",
    (address) => {
      expect(isSyntheticRecipient(address)).toBe(false);
    },
  );

  it.each([
    "a@example.com@gmail.com",
    "a@gmail.com@example.com",
    "@@example.com",
    "example.com",
    "@example.com",
    "a@",
    "",
    "@",
    '"a@example.com"@gmail.com',
    '"a b"@example.com',
    "<a@example.com>",
    "Name <a@gmail.com>",
    "a@example.com,b@gmail.com",
    "a@example.com;b@gmail.com",
    "a@example.com b@gmail.com",
    "a@example.com:25",
    "a@example.com/x",
    "a@example.com?x",
    "a@example.com#x",
    "a@[192.0.2.1]",
    "a@192.0.2.1",
    "a@[IPv6:2001:db8::1]",
    "a@example.com\r\nBcc: x@gmail.com",
    "a@example.com%0d%0a",
  ])("AC-1 refuses the malformed or hostile form %j", (address) => {
    expect(isSyntheticRecipient(address)).toBe(false);
  });

  it.each([
    " a@example.com",
    "a@example.com ",
    "a@example.com\n",
    "a@example.com\t",
    "a@example.com\u0000",
    "a@example.com\u007f",
    "a@example.com\u2028",
    "a@example\u00a0.com",
    "\u00a0a@example.com",
  ])("AC-1 does not trim: whitespace and control characters give false (%j)", (address) => {
    expect(isSyntheticRecipient(address)).toBe(false);
  });

  it.each([
    "a@ex\u0430mple.com", // Cyrillic a
    "a@\u0435xample.com", // Cyrillic e
    "a@\uFF45\uFF58\uFF41\uFF4D\uFF50\uFF4C\uFF45.com", // full-width letters
    "a@example.t\u0435st", // Cyrillic e in the reserved TLD
    "a@example.\u212Aom",
    "delivered@resend.dev\u200b",
  ])("AC-1 refuses a look-alike domain with non-ASCII characters (%s)", (address) => {
    expect(isSyntheticRecipient(address)).toBe(false);
  });

  it.each([
    "delivered+@resend.dev",
    "delivered+a b@resend.dev",
    "delivered+.x@resend.dev",
    "delivered+x.@resend.dev",
    "delivered+a..b@resend.dev",
    "delivered+é@resend.dev",
    "delivered+\u212A@resend.dev",
    "delivered+a@b@resend.dev",
    "delivered+a%20b@resend.dev",
    'delivered+"x"@resend.dev',
    "delivered+a!b@resend.dev",
    `delivered+${"x".repeat(200)}@resend.dev`,
    // 64 characters is the most the local part may hold: "delivered+" is 10, so a 55-character label is 65.
    `delivered+${"x".repeat(55)}@resend.dev`,
  ])("AC-1 refuses the sink label %j (architecture 'Sink label rule')", (address) => {
    expect(isSyntheticRecipient(address)).toBe(false);
  });

  it("AC-1 accepts a sink local part of exactly 64 characters and refuses 65", () => {
    expect(isSyntheticRecipient(`delivered+${"x".repeat(54)}@resend.dev`)).toBe(true);
    expect(isSyntheticRecipient(`complained+${"x".repeat(53)}@resend.dev`)).toBe(true);
    expect(isSyntheticRecipient(`complained+${"x".repeat(54)}@resend.dev`)).toBe(false);
  });

  describe("the 254-character address limit (architecture 'Sink label rule', PO ruling 15534)", () => {
    // 64-character local part + "@" + a domain of 63-character labels ending in example.com.
    const ofLength = (total: number): string => {
      const filler = total - (64 + 1 + 63 + 1 + 63 + 1 + "example.com".length + 1);
      return `${"a".repeat(64)}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(filler)}.example.com`;
    };

    it("AC-1 accepts an address of exactly 254 characters and refuses 255", () => {
      expect(ofLength(254)).toHaveLength(254);
      expect(ofLength(255)).toHaveLength(255);
      expect(isSyntheticRecipient(ofLength(254))).toBe(true);
      expect(isSyntheticRecipient(ofLength(255))).toBe(false);
    });

    it("AC-1 applies the same cap to the sink check", () => {
      // A sink address is at most 75 characters, so the cap cannot bind it; the long form is refused.
      expect(isResendTestSink(`delivered+${"x".repeat(54)}@resend.dev`)).toBe(true);
      expect(isResendTestSink(`delivered+${"x".repeat(300)}@resend.dev`)).toBe(false);
      expect(isResendTestSink(ofLength(254))).toBe(false);
    });
  });

  it.each([undefined, null, 42, {}, [], Symbol("a"), true, () => "a@example.com"])(
    "AC-1 returns false for non-string input and never throws (%s)",
    (input) => {
      // cast: the exported predicate is also called with untyped values; this is the boundary case.
      expect(isSyntheticRecipient(input as never)).toBe(false);
    },
  );

  it("AC-1 is pure: the same input gives the same answer and a long hostile string is quick", () => {
    expect(isSyntheticRecipient("A@Example.COM")).toBe(true);
    expect(isSyntheticRecipient("A@Example.COM")).toBe(true);
    const started = performance.now();
    expect(isSyntheticRecipient("a".repeat(100_000))).toBe(false);
    expect(isSyntheticRecipient(`a@${".a".repeat(50_000)}`)).toBe(false);
    expect(performance.now() - started).toBeLessThan(500);
  });
});

describe("isResendTestSink (AC-2)", () => {
  it.each(["delivered@resend.dev", "Bounced+t1@Resend.DEV", "suppressed+a.b@resend.dev"])(
    "AC-2 recognises the provider test sink %s",
    (address) => {
      expect(isResendTestSink(address)).toBe(true);
    },
  );

  it.each(["a@example.test", "a@example.com", "a@resend.dev", "delivered+@resend.dev", 42])(
    "AC-2 does not call %s a provider test sink",
    (address) => {
      expect(isResendTestSink(address as never)).toBe(false);
    },
  );
});
