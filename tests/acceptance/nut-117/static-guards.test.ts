import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import messages from "../../../src/messages/en.json";
import { readText, ROOT } from "../../support/files";

// QA source guards for NUT-117 (docs/07-qa/NUT-117-test-cases.md AC6-16, AC7-04, AC8-01, AC9-04).

function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value !== "object" || value === null) return [];
  return Object.values(value).flatMap(strings);
}

function sources(directory: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(join(ROOT, directory))) {
    const path = `${directory}/${entry}`;
    if (path.startsWith("src/generated")) continue;
    if (statSync(join(ROOT, path)).isDirectory()) found.push(...sources(path));
    else if (/\.(ts|tsx)$/.test(path) && !/\.test\.(ts|tsx)$/.test(path)) found.push(path);
  }
  return found;
}

/** Wording that would claim only the last mailed link works (AC-6, ux-spec 4.8.2 testable 8). */
const NEWEST_ONLY =
  /newest link|latest link|most recent link|only the (newest|latest|last|new) |(older|previous|earlier) links? (no longer|will not|stops?)|newer link/i;

describe("AC-6 and AC-8 copy", () => {
  it("AC6-16 no string says that only the newest link works", () => {
    expect(strings(messages).filter((text) => NEWEST_ONLY.test(text))).toEqual([]);
    // Not vacuous: the sentence the first UX draft had is caught.
    expect(NEWEST_ONLY.test("Only the newest link works.")).toBe(true);
    expect(NEWEST_ONLY.test("a newer link may have replaced it")).toBe(true);
  });

  it("AC8-01 there is no 'Open my email app' and no 'Wrong email? Change it' string", () => {
    const all = strings(messages).join("\n");
    expect(all).not.toMatch(/open my email app/i);
    expect(all).not.toMatch(/wrong email\?/i);
  });
});

describe("AC-7 the guard and the absence of a diary write", () => {
  it("AC7-04 the guard's documentation names every diary-writing action and condition C75", () => {
    const source = readText("src/server/auth/guards.ts");
    const at = source.indexOf("export async function requireVerifiedUser");
    const documentation = source.slice(source.lastIndexOf("/**", at), at);
    expect(documentation).toMatch(/EVERY Server Action or route handler that writes a diary row/);
    expect(documentation).toContain("C75");
  });

  it("AC7-04 and AC10-08 no diary table, diary write action or Add food control exists yet", () => {
    const models = [...readText("prisma/schema.prisma").matchAll(/^model (\w+)/gm)].map(
      (match) => match[1] ?? "",
    );
    expect(models.filter((name) => /diary|meal|entry|food/i.test(name))).toEqual([]);
    const actions = sources("src/actions");
    expect(actions).toEqual(["src/actions/auth.ts"]);
    expect(strings(messages).filter((text) => /^add food$/i.test(text))).toEqual([]);
    expect(sources("src").filter((path) => />\s*Add food\s*</.test(readText(path)))).toEqual([]);
  });
});
