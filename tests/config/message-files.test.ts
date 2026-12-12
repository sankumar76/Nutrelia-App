import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, filesUnder, readJson, readText } from "../support/files";

// Guard for the one recorded exception to the single message file (architecture section 10,
// v1.0.7; NFR-10; NUT-15 STD-01). Root error boundaries are Client Components in the root segment,
// so everything they import loads on every route; their strings therefore sit in a second file.
// A new message file needs an architecture ruling and an edit to ALLOWED_FILES here.

const MESSAGES_DIRECTORY = "src/messages";
const MAIN_FILE = "en.json";
const ERROR_PAGE_FILE = "error-page.en.json";
const ALLOWED_FILES = [MAIN_FILE, ERROR_PAGE_FILE];
/** The only modules that may import the error-page strings (`global-error.tsx` arrives in STORY-01.08). */
const ALLOWED_IMPORTERS = ["src/app/error.tsx", "src/app/global-error.tsx"];
const SOURCE_FILE = /\.(?:ts|tsx|js|jsx|mjs|cjs)$/;
const TEST_FILE = /\.test\.(?:ts|tsx)$/;

describe("message files (NFR-10, architecture section 10)", () => {
  it("holds exactly the allowed message files in src/messages", () => {
    const found = readdirSync(resolve(ROOT, MESSAGES_DIRECTORY)).sort();
    expect(found).toEqual([...ALLOWED_FILES].sort());
  });

  it("is imported by the root error boundaries only (tests may read it to assert on it)", () => {
    const importers = filesUnder("src")
      .filter((path) => SOURCE_FILE.test(path) && !TEST_FILE.test(path))
      .filter((path) => readText(path).includes(ERROR_PAGE_FILE));
    expect(importers.filter((path) => !ALLOWED_IMPORTERS.includes(path))).toEqual([]);
    // The boundary that exists today really does use it, so the allow-list is not a dead letter.
    expect(importers).toContain("src/app/error.tsx");
  });

  it("holds string values only, flat, in the error-page file", () => {
    const entries = Object.entries(readJson(`${MESSAGES_DIRECTORY}/${ERROR_PAGE_FILE}`));
    expect(entries.length).toBeGreaterThan(0);
    for (const [key, value] of entries) {
      expect(typeof value, `${key} must be a string`).toBe("string");
    }
  });
});
