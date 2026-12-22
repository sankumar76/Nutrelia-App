import { describe, expect, it } from "vitest";
import { isResendTestSink, isSyntheticRecipient } from "../../../src/server/email/email-policy";
import { oracle, sampleAddresses } from "./oracle";

// QA acceptance, NUT-98 AC-1 (docs/07-qa/NUT-98-test-cases.md AC1-01..AC1-42, AC1-60): the
// isSyntheticRecipient decision table from the AC text, the product-owner rulings (Jira 15534) and
// the architect's sink-label rule (Jira 15541), plus a differential run against an independent
// oracle (./oracle.ts, which imports nothing from src/).

const label = (n: number): string => "a".repeat(n);

const TRUE_CASES: ReadonlyArray<readonly [string, string]> = [
  ["AC1-01", "a@example.test"],
  ["AC1-01", "A@Sub.Example.ORG"],
  ["AC1-01", "delivered+t1@resend.dev"],
  ["AC1-03", "a@example.com"],
  ["AC1-03", "a.b@example.net"],
  ["AC1-03", "a+b@example.org"],
  ["AC1-03", `${label(64)}@example.com`],
  ["AC1-04", "a@x.example.com"],
  ["AC1-04", "a@a.b.c.example.net"],
  ["AC1-04", "a@WWW.EXAMPLE.ORG"],
  ["AC1-05", "a@x.test"],
  ["AC1-05", "a@x.y.test"],
  ["AC1-05", "a@x.example"],
  ["AC1-05", "a@x.invalid"],
  ["AC1-05", "a@x.localhost"],
  ["AC1-06", "a@eXaMpLe.NeT"],
  ["AC1-06", "DELIVERED@RESEND.DEV"],
  ["AC1-06", "Bounced@Resend.Dev"],
  ["AC1-07", "delivered@resend.dev"],
  ["AC1-07", "bounced+t1@resend.dev"],
  ["AC1-07", "complained+label.with.dots@resend.dev"],
  ["AC1-07", "suppressed+a+b@resend.dev"],
  ["AC1-14", "delivered++x@resend.dev"],
  ["AC1-37", "delivered+a.b-c_d@resend.dev"],
  // architect: label up to 54 after "delivered+" (local part 64)
  ["AC1-37", `delivered+${label(54)}@resend.dev`],
  ["AC1-37", `bounced+${label(56)}@resend.dev`],
  ["AC1-37", `complained+${label(53)}@resend.dev`],
  ["AC1-37", `suppressed+${label(53)}@resend.dev`],
];

const FALSE_CASES: ReadonlyArray<readonly [string, unknown]> = [
  ["AC1-02", "a@gmail.com"],
  ["AC1-02", "a@example.co.uk"],
  ["AC1-02", "a@testing.com"],
  ["AC1-02", "a@resend.dev"],
  ["AC1-02", "x@notexample.com"],
  ["AC1-02", "a@example.com.evil.io"],
  ["AC1-02", "a@example.test."],
  ["AC1-08", "a@example.com.au"],
  ["AC1-08", "a@example.co"],
  ["AC1-08", "a@example.de"],
  ["AC1-08", "a@example.org.uk"],
  ["AC1-09", "a@myexample.org"],
  ["AC1-09", "a@example-com.net"],
  ["AC1-09", "a@examplecom.net"],
  ["AC1-09", "a@example.comm"],
  ["AC1-09", "a@example.net.evil.io"],
  ["AC1-10", "a@x.tests"],
  ["AC1-10", "a@x.testx"],
  ["AC1-10", "a@x.test.com"],
  ["AC1-10", "a@x.examples"],
  ["AC1-10", "a@test.com"],
  ["AC1-10", "a@localhost.com"],
  // PO ruling QA-OQ-4 (a): bare reserved name, no dot
  ["AC1-33", "a@test"],
  ["AC1-33", "a@example"],
  ["AC1-33", "a@invalid"],
  ["AC1-33", "a@localhost"],
  // PO ruling (b) and architect rule: empty label, dot rules, non-ASCII, 55-char label
  ["AC1-37", "delivered+@resend.dev"],
  ["AC1-37", "delivered+.x@resend.dev"],
  ["AC1-37", "delivered+x.@resend.dev"],
  ["AC1-37", "delivered+a..b@resend.dev"],
  ["AC1-37", "delivered+é@resend.dev"],
  ["AC1-37", "delivered+a b@resend.dev"],
  ["AC1-37", `delivered+${label(55)}@resend.dev`],
  ["AC1-37", `delivered+${label(200)}@resend.dev`],
  ["AC1-37", "\u212Aelivered@resend.dev"],
  ["AC1-37", "delivered@sub.resend.dev"],
  ["AC1-37", "deliveredx@resend.dev"],
  ["AC1-37", "delivered.x@resend.dev"],
  ["AC1-37", "a@myresend.dev"],
  ["AC1-37", "a@resend.dev.evil.io"],
  // PO ruling (d): no trim
  ["AC1-42", " a@example.com"],
  ["AC1-42", "a@example.com "],
  ["AC1-42", "a@example.com\n"],
  ["AC1-42", "a@example.com\u0000"],
  ["AC1-42", "\ta@example.com"],
  // parser tricks
  ["AC1-11", "a@example.com@gmail.com"],
  ["AC1-11", "a@gmail.com@example.com"],
  ["AC1-11", '"a@example.com"@gmail.com'],
  ["AC1-11", "a@example.com,b@gmail.com"],
  ["AC1-11", "a@example.com;b@gmail.com"],
  ["AC1-11", "a@example.com b@gmail.com"],
  ["AC1-11", "<a@example.com>"],
  ["AC1-11", "Name <a@gmail.com>"],
  ["AC1-11", "a@[127.0.0.1]"],
  ["AC1-11", "a@1.2.3.4"],
  // Unicode look-alikes (Cyrillic a, fullwidth)
  ["AC1-12", "a@ex\u0430mple.com"],
  ["AC1-12", "a@\uff45xample.com"],
  ["AC1-12", "a@e\u0301xample.com"],
  // empty and malformed
  ["AC1-13", ""],
  ["AC1-13", "@example.com"],
  ["AC1-13", "a@"],
  ["AC1-13", "example.com"],
  ["AC1-13", "a@.example.com"],
  ["AC1-13", "a@a..example.com"],
  // non-string (PO ruling c): false, never throws
  ["AC1-41", null],
  ["AC1-41", undefined],
  ["AC1-41", 123],
  ["AC1-41", {}],
  ["AC1-41", ["a@example.com"]],
  ["AC1-41", { toString: () => "a@example.com" }],
  ["AC1-41", true],
];

describe("NUT-98 AC-1 isSyntheticRecipient: the listed true forms", () => {
  it.each(TRUE_CASES)("%s true: %s", (_id, address) => {
    expect(isSyntheticRecipient(address)).toBe(true);
    expect(oracle(address), "the QA oracle agrees").toBe(true);
  });
});

describe("NUT-98 AC-1 isSyntheticRecipient: everything else fails closed", () => {
  it.each(FALSE_CASES.map(([id, address]) => [id, JSON.stringify(address), address] as const))(
    "%s false: %s",
    (_id, _shown, address) => {
      expect(() => isSyntheticRecipient(address)).not.toThrow();
      expect(isSyntheticRecipient(address)).toBe(false);
      expect(oracle(address), "the QA oracle agrees").toBe(false);
    },
  );
});

describe("NUT-98 AC-1 length limits (254 address, 64 local part)", () => {
  const tail = "@example.com";
  it("AC1-31 an address of exactly 254 characters is true, 255 is false", () => {
    const at254 = `${"a".repeat(254 - tail.length)}${tail}`;
    expect(at254).toHaveLength(254);
    expect(isSyntheticRecipient(at254)).toBe(true);
    expect(isSyntheticRecipient(`a${at254}`)).toBe(false);
    expect(oracle(at254)).toBe(true);
    expect(oracle(`a${at254}`)).toBe(false);
  });
  it("AC1-32 a sink local part of 64 is true, 65 is false", () => {
    const sixtyFour = `delivered+${"a".repeat(54)}`;
    expect(sixtyFour).toHaveLength(64);
    expect(isSyntheticRecipient(`${sixtyFour}@resend.dev`)).toBe(true);
    expect(isSyntheticRecipient(`${sixtyFour}a@resend.dev`)).toBe(false);
  });
  it("AC1-31 a very long input is false and fast (no backtracking blow-up)", () => {
    const started = performance.now();
    for (const input of [
      `${"a+".repeat(50_000)}@resend.dev`,
      `delivered+${"a.".repeat(50_000)}@resend.dev`,
      `a@${"x.".repeat(50_000)}example.com`,
    ]) {
      expect(isSyntheticRecipient(input)).toBe(false);
    }
    expect(performance.now() - started).toBeLessThan(500);
  });
});

describe("NUT-98 AC-1 isResendTestSink: only the four sinks reach the provider", () => {
  it.each([
    ["delivered@resend.dev", true],
    ["bounced+t1@resend.dev", true],
    ["Complained+X@Resend.DEV", true],
    ["a@example.test", false],
    ["a@example.com", false],
    ["a@resend.dev", false],
    ["delivered+@resend.dev", false],
    ["delivered@sub.resend.dev", false],
    ["delivered@resend.dev.example.com", false],
    ["delivered@resend.dev\n", false],
  ])("AC1-34 %s sink=%s", (address, expected) => {
    expect(isResendTestSink(address)).toBe(expected);
  });
  it("AC1-34 a sink is always synthetic (the two functions never disagree the unsafe way)", () => {
    for (const address of sampleAddresses(98, 4000)) {
      if (isResendTestSink(address)) expect(isSyntheticRecipient(address), address).toBe(true);
    }
  });
});

describe("NUT-98 AC-1 differential run against the QA oracle", () => {
  for (const seed of [1, 98, 2026, 1221]) {
    it(`AC1-60 seed ${String(seed)}: 6000 generated addresses agree with the oracle`, () => {
      const disagreements = sampleAddresses(seed, 6000)
        .filter((address) => isSyntheticRecipient(address) !== oracle(address))
        .slice(0, 10);
      expect(disagreements.map((address) => JSON.stringify(address))).toEqual([]);
    });
  }
  it("AC1-60 the generator reaches both outcomes in volume (a vacuous run proves nothing)", () => {
    const sample = sampleAddresses(7, 6000);
    const trues = sample.filter(oracle).length;
    expect(trues).toBeGreaterThan(300);
    expect(sample.length - trues).toBeGreaterThan(3000);
  });
});

describe("NUT-98 AC-1 purity", () => {
  it("AC1-40 repeated calls give the same answer and nothing is mutated", () => {
    const input = "A@Sub.Example.ORG";
    const first = isSyntheticRecipient(input);
    for (let n = 0; n < 5; n += 1) expect(isSyntheticRecipient(input)).toBe(first);
    expect(input).toBe("A@Sub.Example.ORG");
  });
});
