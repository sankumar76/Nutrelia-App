import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PasswordStrength } from "./password-strength";

// AC-4: a live strength meter that tells assistive technology its name, value and maximum, and
// whose written level carries the meaning (colour is a second cue).

const TEXT = {
  empty: "Strength: Not entered yet",
  weak: "Strength: Weak",
  fair: "Strength: Fair",
  good: "Strength: Good",
  strong: "Strength: Strong",
} as const;

function render(password: string): string {
  return renderToStaticMarkup(
    <PasswordStrength password={password} label="Password strength" text={TEXT} />,
  );
}

describe("PasswordStrength", () => {
  it("is a meter with a name, a range and a text value", () => {
    const html = render("");
    expect(html).toContain('role="meter"');
    expect(html).toContain('aria-label="Password strength"');
    expect(html).toContain('aria-valuemin="0"');
    expect(html).toContain('aria-valuemax="4"');
    expect(html).toContain('aria-valuenow="0"');
    expect(html).toContain('aria-valuetext="Strength: Not entered yet"');
  });

  it("is not a live region, so typing does not make a screen reader chatter", () => {
    expect(render("abc12345")).not.toMatch(/aria-live|role="(alert|status)"/);
  });

  it.each([
    ["Aa1", "weak"],
    ["abcd1234", "weak"],
    ["Horse-battery-staple-9", "strong"],
  ])("reports %j as %s in text and in the value", (password, level) => {
    const html = render(password);
    expect(html).toContain(`data-level="${level}"`);
    expect(html).toContain(TEXT[level as keyof typeof TEXT]);
    expect(html).toContain(`aria-valuetext="${TEXT[level as keyof typeof TEXT]}"`);
  });

  it("lights as many segments as the score and hides the segments from assistive technology", () => {
    const html = render("Horse-battery-staple-9");
    const segments = html.match(/<span aria-hidden="true"[^>]*>/g) ?? [];
    expect(segments).toHaveLength(4);
    expect(segments.filter((segment) => segment.includes("bg-border"))).toHaveLength(0);
    const empty = render("").match(/<span aria-hidden="true"[^>]*>/g) ?? [];
    expect(empty.every((segment) => segment.includes("bg-border"))).toBe(true);
  });

  it("never prints the password", () => {
    expect(render("Secret-Pass-Phrase-123")).not.toContain("Secret-Pass-Phrase-123");
  });
});
