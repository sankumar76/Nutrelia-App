import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ALLOWED_EMAIL_DOMAINS,
  SCANNED_DIRECTORIES,
  findDisallowedEmails,
  scanSeedData,
} from "../../support/seed-scan";
import { ROOT, readRepoFile } from "./helpers";

// AC-7 (QA design AC7-04..AC7-13): what the developer's tests/seed-scan.test.ts does not cover,
// plus the wiring around the scan. Bad addresses are assembled at runtime so no committed line is
// itself an offender or a secret.

const bad = (name: string, domain: string): string => `${name}@${domain}`;

function withRoot<T>(action: (root: string) => T): T {
  const root = mkdtempSync(join(tmpdir(), "nutrelia-qa-scan-"));
  try {
    return action(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe("AC-7: the rule itself", () => {
  it("AC7-01 the allowed domains are exactly example.test and resend.dev", () => {
    expect([...ALLOWED_EMAIL_DOMAINS].sort()).toEqual(["example.test", "resend.dev"]);
  });

  it("AC7-04 case does not matter for the domain, in either direction", () => {
    expect(findDisallowedEmails(bad("X", "EXAMPLE.TEST"))).toEqual([]);
    expect(findDisallowedEmails(bad("X", "GMAIL.COM"))).toEqual([bad("x", "gmail.com")]);
  });

  it.each([
    ["trailing comma", `"${bad("x", "gmail.com")},"`],
    ["trailing full stop", `Mail ${bad("x", "gmail.com")}.`],
    ["inside angle brackets", `<${bad("x", "gmail.com")}>`],
    ["CRLF line ending", `a: 1\r\n${bad("x", "gmail.com")}\r\n`],
    ["unicode local part", bad("élève", "gmail.com")],
    ["percent-encoded local part", bad("a%40b", "gmail.com")],
  ])("AC7-05 finds a bad address %s", (_name, text) => {
    expect(findDisallowedEmails(text)).toHaveLength(1);
  });

  it("AC7-05 several bad addresses on one line are all reported, in order", () => {
    expect(findDisallowedEmails(`${bad("a", "gmail.com")} ${bad("b", "yahoo.com")}`)).toEqual([
      bad("a", "gmail.com"),
      bad("b", "yahoo.com"),
    ]);
  });

  it("AC7-12 the report carries the address only: no surrounding file content", () => {
    const text = `const secret = "${["SENTINEL", "SECRET", "7f3a9c"].join("_")}"; // ${bad("x", "gmail.com")}`;
    withRoot((root) => {
      mkdirSync(join(root, "prisma", "seed"), { recursive: true });
      writeFileSync(join(root, "prisma", "seed", "a.ts"), text);
      const result = scanSeedData(root);
      expect(result.offenders).toEqual([
        { file: "prisma/seed/a.ts", address: bad("x", "gmail.com") },
      ]);
      expect(JSON.stringify(result)).not.toContain("SENTINEL");
    });
  });
});

describe("AC-7: which files are scanned", () => {
  it("AC7-08 the scanned directories are the three seed-data locations", () => {
    expect([...SCANNED_DIRECTORIES]).toEqual(["prisma/seed", "tests/fixtures", "tests/factories"]);
  });

  it.each([".ts", ".json", ".csv", ".sql", ".md", ""])(
    "AC7-08 a bad address in a %j file, nested three levels down, fails the scan",
    (extension) => {
      withRoot((root) => {
        const nested = join(root, "tests", "fixtures", "a", "b", "c");
        mkdirSync(nested, { recursive: true });
        writeFileSync(join(nested, `data${extension}`), `${bad("x", "gmail.com")}\n`);
        expect(scanSeedData(root).offenders).toHaveLength(1);
      });
    },
  );

  it("AC7-08 other locations are not scanned: docs, node_modules and a lock file may name any domain", () => {
    withRoot((root) => {
      for (const path of [
        "docs/a.md",
        "node_modules/x/index.js",
        "package-lock.json",
        "src/a.ts",
      ]) {
        mkdirSync(join(root, path, ".."), { recursive: true });
        writeFileSync(join(root, path), `${bad("x", "gmail.com")}\n`);
      }
      expect(scanSeedData(root)).toEqual({ filesExamined: [], offenders: [] });
    });
  });

  it("AC7-07 empty and dot files in a scanned directory are not an error", () => {
    withRoot((root) => {
      mkdirSync(join(root, "tests", "factories"), { recursive: true });
      writeFileSync(join(root, "tests", "factories", ".gitkeep"), "");
      expect(scanSeedData(root)).toEqual({
        filesExamined: ["tests/factories/.gitkeep"],
        offenders: [],
      });
    });
  });

  it("AC7-07 a glob typo cannot make the real scan vacuous: the seed files are examined", () => {
    const result = scanSeedData(ROOT);
    expect(result.offenders).toEqual([]);
    expect(result.filesExamined).toEqual(
      expect.arrayContaining(["prisma/seed/index.ts", "prisma/seed/preview.ts"]),
    );
    // Seeds, fixtures and factories as a group (data-driven: later stories add files here).
    for (const directory of SCANNED_DIRECTORIES) {
      expect(
        result.filesExamined.some((file) => file.startsWith(`${directory}/`)),
        directory,
      ).toBe(true);
    }
  });
});

describe("AC-7: the scan runs in CI and its negative fixture is not scanned", () => {
  it("AC7-09 tests/seed-scan.test.ts is matched by the Vitest include pattern that `npm test` uses", () => {
    expect(readRepoFile("vitest.config.ts")).toContain('"tests/**/*.test.ts"');
    expect(readRepoFile("package.json")).toContain('"test": "vitest run --coverage"');
  });

  it("AC7-10 the negative fixtures live outside every scanned directory (else the suite would fail itself)", () => {
    for (const file of [
      "tests/seed-scan.test.ts",
      "tests/support/seed-scan.ts",
      "tests/acceptance/nut-12/ac7-seed-scan.test.ts",
    ]) {
      expect(
        SCANNED_DIRECTORIES.some((directory) => file.startsWith(`${directory}/`)),
        file,
      ).toBe(false);
    }
  });

  it("AC7-13 hygiene beyond emails: no phone numbers, national ids or long digit runs in seeds, fixtures, factories", () => {
    const { filesExamined } = scanSeedData(ROOT);
    for (const file of filesExamined) {
      const text = readRepoFile(file);
      expect(text, file).not.toMatch(/\+91|\b[6-9]\d{9}\b|\b\d{4}\s\d{4}\s\d{4}\b|\b\d{12}\b/);
    }
  });
});
