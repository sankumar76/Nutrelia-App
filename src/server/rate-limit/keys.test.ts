import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { IDENTIFIER_MAX_LENGTH } from "@/lib/contracts/login-fields";
import {
  accountKey,
  emailKey,
  globalSignupKey,
  hashKey,
  ipKey,
  unknownIdentifierKey,
  usernameKey,
} from "./keys";

const SECRET = "keys-test-only-secret-not-a-real-secret-0000";
const OTHER_SECRET = "keys-test-other-secret-not-a-real-secret-111";
const HEX_SHA256 = /^[0-9a-f]{64}$/;

describe("key derivation (NUT-97 AC-3, AC-4, AC-17)", () => {
  it("matches the documented input and encoding with a known answer (QA-OQ-3, SEC-04)", () => {
    // HMAC-SHA256(key = secret as UTF-8, message = "<keyType>\0<space>\0<value>" as UTF-8), lower-case
    // hex. The literal was made once outside the code under test; a change of separator, field
    // order or encoding would silently reset every counter, so it must fail here.
    const expected = "9ac0ebef84efc427d1b88790043ac91056a7e491ebcba40e2e0af08c0481315a";
    expect(hashKey(SECRET, accountKey("acct-0001"))).toBe(expected);
    expect(
      createHmac("sha256", Buffer.from(SECRET, "utf8"))
        .update(Buffer.from("ACCOUNT\u0000account-id\u0000acct-0001", "utf8"))
        .digest("hex"),
    ).toBe(expected);
  });

  it("gives a deterministic 64-character hex HMAC-SHA256", () => {
    const key = emailKey("Person@Example.com");
    expect(hashKey(SECRET, key)).toMatch(HEX_SHA256);
    expect(hashKey(SECRET, key)).toBe(hashKey(SECRET, emailKey("Person@Example.com")));
  });

  it("is keyed: another secret gives another hash, and the hash never contains the input", () => {
    const key = emailKey("person@example.com");
    expect(hashKey(SECRET, key)).not.toBe(hashKey(OTHER_SECRET, key));
    expect(hashKey(SECRET, key)).not.toContain("person");
    expect(hashKey(SECRET, ipKey("203.0.113.7"))).not.toContain("203");
  });

  it("normalises an email (trimmed, lower-cased) and a User ID (lower-cased)", () => {
    expect(hashKey(SECRET, emailKey("  A@B.Example "))).toBe(
      hashKey(SECRET, emailKey("a@b.example")),
    );
    expect(hashKey(SECRET, usernameKey("QA_User"))).toBe(hashKey(SECRET, usernameKey("qa_user")));
  });

  it("normalises an unknown identifier (trimmed, lower-cased), so spellings share one key", () => {
    const base = hashKey(SECRET, unknownIdentifierKey("qa_ghost"));
    expect(hashKey(SECRET, unknownIdentifierKey("  QA_Ghost  "))).toBe(base);
    expect(hashKey(SECRET, unknownIdentifierKey("qa_ghos"))).not.toBe(base);
  });

  it("separates key spaces: the same text never gives the same hash across spaces", () => {
    const text = "same-text";
    const hashes = [
      accountKey(text),
      unknownIdentifierKey(text),
      emailKey(text),
      usernameKey(text),
      ipKey(text),
    ].map((key) => hashKey(SECRET, key));
    expect(new Set(hashes).size).toBe(hashes.length);
  });

  it("keeps an unknown identifier equal to a real account id apart from that account's key", () => {
    const accountId = "k9x2m4n6p8q1r3s5t7v9w2y4z6a8c1d3";
    expect(hashKey(SECRET, unknownIdentifierKey(accountId))).not.toBe(
      hashKey(SECRET, accountKey(accountId)),
    );
  });

  it("does not fold the case of an account id", () => {
    expect(hashKey(SECRET, accountKey("AbC"))).not.toBe(hashKey(SECRET, accountKey("abc")));
  });

  it("has one constant global key", () => {
    expect(hashKey(SECRET, globalSignupKey())).toBe(hashKey(SECRET, globalSignupKey()));
    expect(globalSignupKey().keyType).toBe("GLOBAL");
  });

  it("refuses an input longer than IDENTIFIER_MAX_LENGTH, so no list-size DoS reaches the HMAC (#74)", () => {
    const longest = "a".repeat(IDENTIFIER_MAX_LENGTH);
    expect(hashKey(SECRET, unknownIdentifierKey(longest))).toMatch(HEX_SHA256);
    expect(() => hashKey(SECRET, unknownIdentifierKey(`${longest}a`))).toThrow(RangeError);
    expect(() => hashKey(SECRET, emailKey("a".repeat(1_000_000)))).toThrow(RangeError);
  });

  it("reports the key type of each constructor", () => {
    expect(accountKey("x").keyType).toBe("ACCOUNT");
    expect(unknownIdentifierKey("x").keyType).toBe("ACCOUNT");
    expect(emailKey("x").keyType).toBe("EMAIL");
    expect(usernameKey("x").keyType).toBe("USERNAME");
    expect(ipKey("x").keyType).toBe("IP");
  });
});
