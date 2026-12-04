import { describe, expect, it } from "vitest";
import { asArray, asRecord, git, readJson, readText } from "./helpers";

describe("AC-7: Husky and lint-staged pre-commit configuration", () => {
  it("AC7-01 .husky/pre-commit is tracked, calls lint-staged and has LF line endings", () => {
    expect(git("ls-files", ".husky/pre-commit")).toBe(".husky/pre-commit");
    const hook = readText(".husky/pre-commit");
    expect(hook).toContain("lint-staged");
    expect(hook).not.toContain("\r");
  });

  it("AC7-01 .gitattributes forces LF for Husky hooks (CRLF breaks them on Linux)", () => {
    expect(readText(".gitattributes")).toMatch(/^\.husky\/\*\s+text\s+eol=lf/m);
  });

  it("AC7-01 `prepare` installs Husky", () => {
    expect(asRecord(readJson("package.json")["scripts"])["prepare"]).toBe("husky");
  });

  it("AC7-07 lint-staged runs ESLint + Prettier on code and Prettier only on data/doc files", () => {
    const config = asRecord(readJson("package.json")["lint-staged"]);
    const code = asArray(config["*.{ts,tsx,js,mjs}"]).map(String);
    expect(code.some((command) => command.startsWith("eslint"))).toBe(true);
    expect(code.some((command) => command.startsWith("prettier"))).toBe(true);
    const data = asArray(config["*.{json,md,yml,yaml,css}"]).map(String);
    expect(data).toEqual(["prettier --write"]);
  });

  it("AC7-07 ESLint on staged files fails the commit on warnings too", () => {
    const code = asArray(asRecord(readJson("package.json")["lint-staged"])["*.{ts,tsx,js,mjs}"]);
    expect(String(code[0])).toContain("--max-warnings=0");
  });
});
