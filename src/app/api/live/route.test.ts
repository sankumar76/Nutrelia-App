import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

// GET /api/live is the monitor target (architecture section 6, probe rule): it must answer without
// any database, so a scheduled caller can never keep Neon awake.

afterEach(() => {
  vi.doUnmock("@/server/db");
  vi.doUnmock("@/server/health");
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("GET /api/live", () => {
  it("answers 200 with exactly { status: ok }, uncached and without cookies", async () => {
    const { GET } = await import("./route");
    const response = GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("is evaluated on every request, not frozen at build time", async () => {
    const route = await import("./route");
    expect(route.dynamic).toBe("force-dynamic");
  });

  it("makes no database call: the database and health modules are never loaded, and no database variable is needed", async () => {
    // A load of either module would run its factory, so a recorded call proves the route used it.
    const loaded = vi.fn();
    vi.doMock("@/server/db", () => {
      loaded("db");
      return { getDb: loaded };
    });
    vi.doMock("@/server/health", () => {
      loaded("health");
      return { isDatabaseUp: loaded };
    });
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("DATABASE_URL_UNPOOLED", "");
    vi.stubEnv("APP_ENV", "");

    const { GET } = await import("./route");
    const response = GET();

    expect(response.status).toBe(200);
    expect(loaded).not.toHaveBeenCalled();
  });

  it("never imports the database, health or Prisma modules (so it cannot wake Neon)", () => {
    // Comment lines are dropped: the file's own header names these modules to warn against them.
    const source = readFileSync(resolve(import.meta.dirname, "route.ts"), "utf8")
      .split(/\r?\n/)
      .filter((line) => !/^\s*\/\//.test(line))
      .join(" ");
    expect(source).not.toMatch(/\bimport\b/);
    expect(source).not.toMatch(/@\/server\/(db|health)|generated\/prisma|\$queryRaw|getDb/);
  });
});
