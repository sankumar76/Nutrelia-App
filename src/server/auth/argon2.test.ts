import { describe, expect, it } from "vitest";
import { ARGON2_OPTIONS, hashPassword, verifyPassword } from "./argon2";

// AC-2: Argon2id with the OWASP minimum parameters; the stored string is self-describing.

describe("argon2", () => {
  it("hashes with Argon2id at 19 MiB, 2 passes, 1 lane", async () => {
    expect(ARGON2_OPTIONS).toEqual({ memoryCost: 19_456, timeCost: 2, parallelism: 1 });
    const stored = await hashPassword("Correct horse 7 battery");
    expect(stored.startsWith("$argon2id$v=19$m=19456,t=2,p=1$")).toBe(true);
  });

  it("does not contain the password and gives a different string each time (random salt)", async () => {
    const password = "Another pass phrase 42";
    const [first, second] = await Promise.all([hashPassword(password), hashPassword(password)]);
    expect(first).not.toBe(second);
    expect(first).not.toContain(password);
  });

  it("verifies the right password and rejects a wrong one", async () => {
    const stored = await hashPassword("right-Password-1");
    await expect(verifyPassword(stored, "right-Password-1")).resolves.toBe(true);
    await expect(verifyPassword(stored, "right-Password-2")).resolves.toBe(false);
    await expect(verifyPassword(stored, "")).resolves.toBe(false);
  });

  it("treats a malformed stored hash as a failed check, not an error", async () => {
    await expect(verifyPassword("not-a-hash", "whatever1")).resolves.toBe(false);
    await expect(verifyPassword("", "whatever1")).resolves.toBe(false);
  });

  it("hashes long and non-ASCII passwords", async () => {
    const password = `${"é".repeat(60)}1`;
    const stored = await hashPassword(password);
    await expect(verifyPassword(stored, password)).resolves.toBe(true);
  });
});
