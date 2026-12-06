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
