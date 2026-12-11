import { describe, expect, it } from "vitest";
import { z } from "zod";
import "./zod-config";

describe("zod-config (NUT-14 AC-4: no CSP violation from Zod)", () => {
  it("turns on jitless mode so Zod never probes new Function() under a strict CSP", () => {
    expect(z.config().jitless).toBe(true);
  });

  it("still validates in jitless mode", () => {
    const schema = z.object({ name: z.string().min(3) });
    expect(schema.safeParse({ name: "Al" }).success).toBe(false);
    expect(schema.safeParse({ name: "Alex" }).success).toBe(true);
  });
});
