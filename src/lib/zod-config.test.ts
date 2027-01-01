import { describe, expect, it } from "vitest";
import { z } from "./zod-config";

describe("zod-config (NUT-14 AC-4: no CSP violation from Zod)", () => {
  it("turns on jitless mode so Zod never probes new Function() under a strict CSP", () => {
    expect(z.config().jitless).toBe(true);
  });

  it("still validates in jitless mode", () => {
    const schema = z.object({ name: z.string().min(3) });
    expect(schema.safeParse({ name: "Al" }).success).toBe(false);
    expect(schema.safeParse({ name: "Alex" }).success).toBe(true);
  });

  it("is the one place that exports z: a schema built from the re-export is jitless from the start", async () => {
    const reexported = await import("./zod-config");
    expect(reexported.z).toBe(z);
    expect(reexported.z.config().jitless).toBe(true);
  });
});

describe("zod surface (NFR-01: the bundler must be able to drop the rest of Zod)", () => {
  it("exposes only the names the app uses, not the whole library", () => {
    expect(Object.keys(z).sort()).toEqual([
      "config",
      "email",
      "enum",
      "literal",
      "looseObject",
      "object",
      "record",
      "string",
      "unknown",
      "url",
    ]);
  });

  it("builds the schemas the app uses", () => {
    expect(z.enum(["a", "b"]).safeParse("a").success).toBe(true);
    expect(z.email().safeParse("a@example.test").success).toBe(true);
    expect(z.url({ protocol: /^postgres(ql)?$/ }).safeParse("postgres://u:p@h/db").success).toBe(
      true,
    );
  });
});
