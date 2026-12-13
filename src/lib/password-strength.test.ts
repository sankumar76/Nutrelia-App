import { describe, expect, it } from "vitest";
import { measurePasswordStrength, STRENGTH_MAX } from "./password-strength";

// Golden cases for the live meter (AC-4). The meter is guidance only; these pin the thresholds.

describe("measurePasswordStrength (AC-4)", () => {
  it.each([
    ["", "empty", 0],
    ["a", "weak", 1],
    ["abc123", "weak", 1],
    ["Ab1!xyz", "weak", 1],
    ["password1", "weak", 1],
    ["Passw0rd", "weak", 1],
    ["Passw0rd!", "fair", 2],
    ["summer2026xyz", "fair", 2],
    ["Summer2026!x", "good", 3],
    ["correct horse battery staple", "good", 3],
    ["Tr0ub4dor&3xyzabc", "strong", 4],
    ["q7#Lm2$vXp9!kR4w", "strong", 4],
  ] as const)("rates %j as %s (%d)", (password, level, score) => {
    expect(measurePasswordStrength(password)).toEqual({ level, score });
  });

  it("never rates a password under 8 characters above Weak, whatever it contains", () => {
    expect(measurePasswordStrength("aB3$xY!").level).toBe("weak");
    expect(measurePasswordStrength("Zz9#Qq!").level).toBe("weak");
  });

  it("rates repeated and sequential patterns lower than the same length of mixed characters", () => {
    expect(measurePasswordStrength("aaaaaaaaaaaaaaaa").level).toBe("weak");
    expect(measurePasswordStrength("abababababababab").level).toBe("weak");
    // A sequence costs one point: 16 letters and digits would be Good, this is Fair.
    expect(measurePasswordStrength("abcdefgh12345678").level).toBe("fair");
    expect(measurePasswordStrength("87654321zyxwvuts").level).toBe("fair");
  });

  it("counts characters, not UTF-16 units, and handles other scripts", () => {
    const emoji = "\u{1F600}".repeat(8);
    expect(measurePasswordStrength(emoji).level).toBe("weak");
    expect(measurePasswordStrength("\u00e9t\u00e9Chaud2026!").score).toBeGreaterThanOrEqual(2);
  });

  it("keeps the score within the meter's range, so aria-valuenow never exceeds aria-valuemax", () => {
    for (const password of ["", "a", "Tr0ub4dor&3xyzabc", "x".repeat(500)]) {
      const { score } = measurePasswordStrength(password);
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(STRENGTH_MAX);
    }
    expect(STRENGTH_MAX).toBe(4);
  });

  it("reads only the first 129 characters, so a huge paste costs nothing per keystroke (PRF-05)", () => {
    const huge = "Tr0ub4dor&3xyzabc".repeat(100_000);
    const started = performance.now();
    expect(measurePasswordStrength(huge)).toEqual(measurePasswordStrength(huge.slice(0, 129)));
    expect(performance.now() - started).toBeLessThan(50);
    // A 128-character password of two-unit characters is read in full.
    expect(measurePasswordStrength("\u{1F600}".repeat(128)).level).toBe("weak");
  });

  it("is a pure function of the text: the same input gives the same answer", () => {
    expect(measurePasswordStrength("Same1password!")).toEqual(
      measurePasswordStrength("Same1password!"),
    );
  });
});
