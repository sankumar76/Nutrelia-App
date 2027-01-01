import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn (NUT-14 AC-3)", () => {
  it("joins class names and drops falsy values", () => {
    expect(cn("p-4", false, undefined, "text-sm")).toBe("p-4 text-sm");
  });

  it("lets the later Tailwind utility win a conflict", () => {
    expect(cn("p-2", "p-4")).toBe("p-4");
  });

  it("accepts conditional objects and arrays", () => {
    expect(cn(["flex", { hidden: false, "items-center": true }])).toBe("flex items-center");
  });
});

describe("cn with the custom theme names (NUT-14 QLT-03)", () => {
  it("keeps a text colour next to a custom font size", () => {
    expect(cn("text-foreground", "text-h2")).toBe("text-foreground text-h2");
    expect(cn("text-primary-foreground", "text-small")).toBe("text-primary-foreground text-small");
  });

  it("lets a custom font size replace another font size", () => {
    expect(cn("text-sm", "text-small")).toBe("text-small");
    expect(cn("text-h1", "text-body")).toBe("text-body");
  });

  it("lets a later text colour replace an earlier one without touching the size", () => {
    expect(cn("text-foreground text-h2", "text-muted-foreground")).toBe(
      "text-h2 text-muted-foreground",
    );
  });

  it("treats shadow-elevated as a shadow step", () => {
    // Classes that exist in our `@theme`, which the compiled tables read: `--shadow-*: initial`
    // leaves `elevated` as the only step.
    expect(cn("shadow-none", "shadow-elevated")).toBe("shadow-elevated");
    expect(cn("shadow-elevated", "shadow-none")).toBe("shadow-none");
  });
});
