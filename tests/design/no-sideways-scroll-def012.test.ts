import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * DEF-012 / NUT-85: a 400-character word must not widen the document. At 1440x900 the
 * repro pushed `html` scrollWidth to 3305 against 1440. The fix is the shell content
 * wrapper with `min-w-0` plus `break-words`, and the same pair on the page container.
 * The measured check lives in the e2e suite; this keeps the contract from being dropped
 * by a later refactor of the shell.
 */
const ROOT = resolve(import.meta.dirname, "../..");

function classesOf(path: string, tag: string): string {
  const source = readFileSync(resolve(ROOT, path), "utf8");
  const match = new RegExp(`<${tag}\\b[^>]*className="([^"]*)"`).exec(source);
  return match?.[1] ?? "";
}

describe("DEF-012: long unbroken text cannot widen the page", () => {
  it("keeps min-w-0 and break-words on the shell content wrapper", () => {
    const source = readFileSync(resolve(ROOT, "src/app/layout.tsx"), "utf8");
    const wrapper = /<div className="([^"]*)">\{children\}<\/div>/.exec(source);
    expect(wrapper, "no shell content wrapper around {children}").not.toBeNull();
    expect(wrapper?.[1]?.split(/\s+/)).toEqual(expect.arrayContaining(["min-w-0", "break-words"]));
  });

  it("keeps min-w-0 and break-words on the page container", () => {
    expect(classesOf("src/app/page.tsx", "main").split(/\s+/)).toEqual(
      expect.arrayContaining(["min-w-0", "break-words"]),
    );
  });
});
