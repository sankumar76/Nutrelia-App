import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { findDisallowedEmails, scanSeedData } from "./support/seed-scan";

// AC-7: the seed-data scan. The negative fixtures live in this file on purpose: this file is not
// under a scanned directory, so the real scan never sees them.
const ROOT = resolve(import.meta.dirname, "..");

describe("AC-7: findDisallowedEmails", () => {
  it.each([
    "a@example.test",
    "ana.k+1@example.test",
    "X@EXAMPLE.TEST",
    "delivered@resend.dev",
    "delivered+tester1@resend.dev",
    "bounced@resend.dev",
    "complained@resend.dev",
    "x@Resend.dev",
  ])("accepts %s", (address) => {
    expect(findDisallowedEmails(`const email = "${address}";`)).toEqual([]);
  });

  it("AC-7 (negative) rejects an address on another domain", () => {
    expect(findDisallowedEmails('const email = "person@gmail.com";')).toEqual(["person@gmail.com"]);
  });

  it.each([
    "x@example.com",
    "x@example.org",
    "x@test.com",
    "x@example.test.com",
    "x@notexample.test",
    "x@example.test.evil.io",
    "x@resend.dev.evil.io",
    "x@myresend.dev",
    "x@sub.example.test",
    "x@ex\u0430mple.test", // Cyrillic a
    "x@example.test.",
    "X@GMAIL.COM",
  ])("rejects the look-alike %s", (address) => {
    expect(findDisallowedEmails(address)).toHaveLength(1);
  });

  it("finds a bad address next to a good one on the same line", () => {
    expect(findDisallowedEmails("a@example.test, b@gmail.com")).toEqual(["b@gmail.com"]);
  });

  it.each([
    ['{"email": "x@gmail.com"}', "JSON"],
    ["id,email\n1,x@gmail.com", "CSV"],
    ["INSERT INTO t (email) VALUES ('x@gmail.com');", "SQL"],
    ["const e = `x@gmail.com`;", "template literal"],
    ["// contact x@gmail.com", "comment"],
    ['<a href="mailto:x@gmail.com">', "mailto link"],
  ])("finds a bad address inside %s", (text) => {
    expect(findDisallowedEmails(text)).toEqual(["x@gmail.com"]);
  });

  it("does not mistake packages, aliases, versions or handles for addresses", () => {
    const text = [
      'import "@types/node"',
      'import x from "@prisma/adapter-pg"',
      'import y from "@/lib/x"',
      "npx pkg@latest",
      "pkg@1.2.3",
      "@Injectable()",
      "follow @someone",
    ].join("\n");
    expect(findDisallowedEmails(text)).toEqual([]);
  });
});

describe("AC-7: scanSeedData", () => {
  it("passes for the real seeds, fixtures and factories, and is not vacuous", () => {
    const result = scanSeedData(ROOT);
    expect(result.offenders).toEqual([]);
    expect(result.filesExamined.length).toBeGreaterThanOrEqual(2);
    expect(result.filesExamined).toContain("prisma/seed/index.ts");
    expect(result.filesExamined).toContain("prisma/seed/preview.ts");
  });

  it("AC-7 (negative) fails when a file in a scanned directory uses another domain", () => {
    const root = mkdtempSync(join(tmpdir(), "nutrelia-scan-"));
    try {
      for (const directory of ["prisma/seed", "tests/fixtures", "tests/factories"]) {
        mkdirSync(join(root, directory), { recursive: true });
        writeFileSync(join(root, directory, "sample.ts"), 'export const e = "person@gmail.com";\n');
      }
      const result = scanSeedData(root);
      expect(result.offenders.map((offender) => offender.file).sort()).toEqual([
        "prisma/seed/sample.ts",
        "tests/factories/sample.ts",
        "tests/fixtures/sample.ts",
      ]);
      expect(result.offenders.every((offender) => offender.address === "person@gmail.com")).toBe(
        true,
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("treats a missing directory as empty, not as an error", () => {
    const root = mkdtempSync(join(tmpdir(), "nutrelia-scan-"));
    try {
      expect(scanSeedData(root)).toEqual({ filesExamined: [], offenders: [] });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
