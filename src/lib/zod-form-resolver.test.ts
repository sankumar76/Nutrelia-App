import type { ResolverOptions } from "react-hook-form";
import { describe, expect, it } from "vitest";
import { z } from "@/lib/zod-config";
import { zodFormResolver } from "./zod-form-resolver";

const schema = z.object({
  name: z.string().min(2, { error: "tooShort" }).max(5, { error: "tooLong" }),
  age: z.string().regex(/^\d+$/, { error: "notANumber" }),
});
type Values = z.infer<typeof schema>;

const options: ResolverOptions<Values> = {
  fields: {},
  shouldUseNativeValidation: false,
  criteriaMode: "firstError",
};

async function resolve(values: Values) {
  return zodFormResolver<Values>(schema)(values, undefined, options);
}

describe("zodFormResolver", () => {
  it("returns the parsed values and no errors for valid input", async () => {
    expect(await resolve({ name: "Sana", age: "42" })).toEqual({
      values: { name: "Sana", age: "42" },
      errors: {},
    });
  });

  it("drops fields the schema does not know", async () => {
    const result = await resolve({ name: "Sana", age: "42", role: "ADMIN" } as Values);
    expect(result.values).toEqual({ name: "Sana", age: "42" });
  });

  it("reports the first message of each invalid field and returns no values", async () => {
    const result = await resolve({ name: "S", age: "x" });
    expect(result.values).toEqual({});
    expect(result.errors).toEqual({
      name: { type: "validation", message: "tooShort" },
      age: { type: "validation", message: "notANumber" },
    });
  });

  it("reports only the invalid field", async () => {
    const result = await resolve({ name: "Sana", age: "x" });
    expect(Object.keys(result.errors)).toEqual(["age"]);
  });

  it("shows the text `translate` gives for a message key", async () => {
    const texts: Record<string, string> = { tooShort: "Too short.", notANumber: "Digits only." };
    const resolver = zodFormResolver<Values>(schema, (key) => texts[key] ?? key);
    const result = await resolver({ name: "S", age: "x" }, undefined, options);
    expect(result.errors).toEqual({
      name: { type: "validation", message: "Too short." },
      age: { type: "validation", message: "Digits only." },
    });
  });

  it("keeps the first of several messages for one field", async () => {
    const both = z.object({
      n: z.string().min(3, { error: "first" }).regex(/^\d+$/, { error: "second" }),
    });
    const result = await zodFormResolver(both)({ n: "a" }, undefined, {
      fields: {},
      shouldUseNativeValidation: false,
      criteriaMode: "firstError",
    });
    expect(result.errors).toEqual({ n: { type: "validation", message: "first" } });
  });
});
