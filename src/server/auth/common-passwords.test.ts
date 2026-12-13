import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { isCommonPassword, readCommonPasswords } from "./common-passwords";

// AC-3: a password on the bundled list is refused, whatever its case; the list is read from disk.

const folder = mkdtempSync(join(tmpdir(), "nutrelia-common-"));
afterAll(() => {
  rmSync(folder, { recursive: true, force: true });
});

function listFile(content: string): string {
  const path = join(folder, `list-${String(Math.random()).slice(2)}.txt`);
  writeFileSync(path, content);
  return path;
}

describe("readCommonPasswords", () => {
  it("reads one entry per line, lower-cased, ignoring blank lines and CRLF", async () => {
    const entries = await readCommonPasswords(
      listFile("Password1\r\n\r\n  QWERTY12  \nabcdefgh\n"),
    );
    expect([...entries].sort()).toEqual(["abcdefgh", "password1", "qwerty12"]);
  });

  it("throws on an empty list rather than letting every password through", async () => {
    await expect(readCommonPasswords(listFile("\n  \n"))).rejects.toThrow();
  });

  it("throws when the file is missing", async () => {
    await expect(readCommonPasswords(join(folder, "missing.txt"))).rejects.toThrow();
  });
});

describe("isCommonPassword (the bundled data/auth/common-passwords.txt)", () => {
  it("flags a listed password", async () => {
    await expect(isCommonPassword("password")).resolves.toBe(true);
    await expect(isCommonPassword("12345678")).resolves.toBe(true);
  });

  it("ignores case", async () => {
    await expect(isCommonPassword("PASSWORD")).resolves.toBe(true);
    await expect(isCommonPassword("PassWord")).resolves.toBe(true);
  });

  it("compares the whole password only, without trimming", async () => {
    await expect(isCommonPassword("xpassword")).resolves.toBe(false);
    await expect(isCommonPassword(" password")).resolves.toBe(false);
    await expect(isCommonPassword("password ")).resolves.toBe(false);
  });

  it("lets an uncommon password through", async () => {
    await expect(isCommonPassword("Tr0ub4dor&3-horse-staple")).resolves.toBe(false);
  });
});
