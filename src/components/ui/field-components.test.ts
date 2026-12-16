import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// NUT-115 AC-4 and AC-9: the pattern every shared field component must follow, written before the
// first Textarea, Select or Command exists. Each file below that is added to src/components/ui must
// size its value text through the `field-text` utility (the `--fs-input` token) and must not use
// `text-sm` / `text-base` on the control itself. The option list that a Select or Command opens is
// not a field and stays 14 px, so it may keep `text-sm`; that is why only the control files are
// scanned for the forbidden classes, and only on the line that names the control's slot.

const UI = resolve(import.meta.dirname);

/** Shared components that take typed or picked text, and the `data-slot` of their control. */
const FIELD_COMPONENTS = [
  { file: "input.tsx", slot: "input" },
  { file: "textarea.tsx", slot: "textarea" },
  { file: "select.tsx", slot: "select-trigger" },
  { file: "native-select.tsx", slot: "native-select" },
  { file: "command.tsx", slot: "command-input" },
  { file: "input-group.tsx", slot: "input-group-control" },
] as const;

/** Shared components that already apply `field-text`, so a control built on one inherits it. */
const COMPOSED_FROM = ["Input", "Textarea"];

/** `true` when the control with this `data-slot` in `source` follows the pattern. */
function followsFieldTextPattern(source: string, slot: string): boolean {
  const marker = `data-slot="${slot}"`;
  let slotAt = source.indexOf(marker);
  if (slotAt === -1) return false;
  // A slot can mark several controls (InputGroupInput and InputGroupTextarea share one): all must pass.
  while (slotAt !== -1) {
    const tagStart = source.lastIndexOf("<", slotAt);
    const tag = /^<([A-Za-z][\w.]*)/.exec(source.slice(tagStart, slotAt))?.[1] ?? "";
    // The control's own element: from its slot to the end of its tag.
    const control = source.slice(slotAt, source.indexOf("/>", slotAt));
    const names = control.split(/[\s"'`,()]+/);
    // `file:text-sm` is the file-picker button, not typed text.
    const forbidden = names.filter(
      (name) => !name.startsWith("file:") && /^(?:[\w-]+:)*text-(?:sm|base)$/.test(name),
    );
    // Built on the shared Input or Textarea, the control gets field-text from them (AC-9: one place).
    const inherits = COMPOSED_FROM.includes(tag);
    if ((!inherits && !names.includes("field-text")) || forbidden.length > 0) return false;
    slotAt = source.indexOf(marker, slotAt + marker.length);
  }
  return true;
}

describe("shared field components follow the field-text pattern (NUT-115 AC-4, AC-9)", () => {
  const present = FIELD_COMPONENTS.filter(({ file }) => existsSync(resolve(UI, file)));

  it("Input is covered (the scan is not vacuous)", () => {
    expect(present.map(({ file }) => file)).toContain("input.tsx");
  });

  it.each(present)("$file sizes its control through field-text", ({ file, slot }) => {
    expect(followsFieldTextPattern(readFileSync(resolve(UI, file), "utf8"), slot)).toBe(true);
  });

  it("detects a control that keeps text-sm or text-base, and one without field-text", () => {
    const ok = '<textarea data-slot="textarea" className={cn("field-text min-h-16", className)} />';
    const small = '<textarea data-slot="textarea" className={cn("text-sm min-h-16", className)} />';
    const base = '<select data-slot="select-trigger" className="field-text md:text-base" />';
    const none = '<textarea data-slot="textarea" className={cn("min-h-16", className)} />';
    expect(followsFieldTextPattern(ok, "textarea")).toBe(true);
    expect(followsFieldTextPattern(small, "textarea")).toBe(false);
    expect(followsFieldTextPattern(base, "select-trigger")).toBe(false);
    expect(followsFieldTextPattern(none, "textarea")).toBe(false);
  });

  it("accepts a control built on the shared Input or Textarea, and still checks every control in the slot", () => {
    const group = [
      '<Input data-slot="input-group-control" className={cn("flex-1", className)} {...props} />',
      '<Textarea data-slot="input-group-control" className={cn("flex-1", className)} {...props} />',
    ].join("\n");
    const oneBad = [
      '<Input data-slot="input-group-control" className="flex-1" />',
      '<textarea data-slot="input-group-control" className="text-sm" />',
    ].join("\n");
    const composedButSmall = '<Input data-slot="input-group-control" className="text-sm" />';
    expect(followsFieldTextPattern(group, "input-group-control")).toBe(true);
    expect(followsFieldTextPattern(oneBad, "input-group-control")).toBe(false);
    expect(followsFieldTextPattern(composedButSmall, "input-group-control")).toBe(false);
  });
});
