import { describe, expect, it } from "vitest";
import { getInitials } from "./initials";

describe("getInitials (NUT-15 AC-1, UX section 4.3)", () => {
  it.each([
    ["priya_s", "PS"],
    ["Priya S.", "PS"],
    ["ab-cd", "AC"],
    ["priya", "P"],
    ["a b c", "AB"],
    ["a__b", "AB"],
    ["  spaced  ", "S"],
    ["a", "A"],
    ["12345", "1"],
    ["\u00E9lan vital", "\u00C9V"],
    ["demo.user", "DU"],
  ])("turns %j into %s", (name, expected) => {
    expect(getInitials(name)).toBe(expected);
  });

  it("shows a question mark when only separators or nothing is left", () => {
    expect(getInitials("_.-")).toBe("?");
    expect(getInitials("")).toBe("?");
    expect(getInitials("   ")).toBe("?");
  });

  it("upper-cases without the locale: Turkish dotted I never appears", () => {
    expect(getInitials("istanbul")).toBe("I");
  });

  it("keeps a whole character, never half of a surrogate pair", () => {
    const initials = getInitials("\u{1F600}smile now");
    expect(initials).toBe("\u{1F600}N");
    expect(initials).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
  });

  it("keeps a base letter with its combining mark together", () => {
    expect(getInitials("e\u0301lan")).toBe("E\u0301");
  });

  it("gives one letter for one very long word", () => {
    expect(getInitials("x".repeat(80))).toBe("X");
  });
});
