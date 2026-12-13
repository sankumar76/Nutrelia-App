import { describe, expect, it } from "vitest";
import { z } from "@/lib/zod-config";
import { zodFieldErrors } from "./field-errors";

describe("zodFieldErrors", () => {
  it("groups issues by field in the order raised and drops repeats", () => {
    const schema = z.object({
      name: z
        .string()
        .min(3, { error: "short" })
        .regex(/\d/, { error: "digit" })
        .max(2, { error: "long" }),
      other: z.string().min(2, { error: "other" }).regex(/x/, { error: "other" }),
    });
    const parsed = schema.safeParse({ name: "a", other: "" });
    if (parsed.success) throw new Error("expected a failure");
    expect(zodFieldErrors(parsed.error)).toEqual({
      name: ["short", "digit"],
      other: ["other"],
    });
  });

  it("returns an empty object when no issue belongs to a field", () => {
    const parsed = z.object({ a: z.string() }).safeParse("text");
    if (parsed.success) throw new Error("expected a failure");
    expect(zodFieldErrors(parsed.error)).toEqual({});
  });
});
