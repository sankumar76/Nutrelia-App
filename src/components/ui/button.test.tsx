import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button, buttonVariants } from "./button";

const VARIANTS = ["default", "outline", "ghost", "destructive"] as const;

describe("Button (NUT-14 AC-3)", () => {
  it.each(VARIANTS)(
    "renders the %s variant with its marker and the tap-target height",
    (variant) => {
      const html = renderToStaticMarkup(<Button variant={variant}>Label</Button>);
      expect(html).toContain(`data-variant="${variant}"`);
      expect(html).toContain("min-h-(--tap)");
    },
  );

  it("gives each of the four variants its own classes", () => {
    const classes = VARIANTS.map((variant) => buttonVariants({ variant }));
    expect(new Set(classes).size).toBe(4);
  });

  it("uses --on-error text on a --error fill for the destructive variant, not white", () => {
    const classes = buttonVariants({ variant: "destructive" });
    expect(classes).toContain("bg-destructive");
    expect(classes).toContain("text-destructive-foreground");
    expect(classes).not.toContain("text-white");
  });

  it("is solid: no gradient on any variant", () => {
    for (const variant of VARIANTS) expect(buttonVariants({ variant })).not.toMatch(/gradient/);
  });

  it("rejects the variants and sizes the UX spec removed", () => {
    // @ts-expect-error `secondary` was removed (UX section 7: four variants only).
    renderToStaticMarkup(<Button variant="secondary">x</Button>);
    // @ts-expect-error `link` was removed.
    renderToStaticMarkup(<Button variant="link">x</Button>);
    // @ts-expect-error `size` does not exist: one size only.
    renderToStaticMarkup(<Button size="lg">x</Button>);
  });

  it("declares exactly the four variants in its source", () => {
    const source = readFileSync(new URL("./button.tsx", import.meta.url), "utf8");
    const block = /variant:\s*\{([\s\S]*?)\n {6}\},/.exec(source)?.[1] ?? "";
    const names = [...block.matchAll(/^\s{8}(\w+):/gm)].map((match) => match[1]);
    expect(names).toEqual([...VARIANTS]);
  });
});
