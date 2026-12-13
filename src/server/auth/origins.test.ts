import { describe, expect, it } from "vitest";
import { buildAuthOrigins } from "./origins";

// AC-9 (trusted origins table): exact origins only, never a wildcard; a preview never trusts
// localhost; a malformed Vercel value is dropped, not repaired; the cookie scheme follows the origin.

const LOCAL = ["http://localhost:3000", "http://localhost:3100"];

describe("buildAuthOrigins", () => {
  it("trusts the two local origins in local development and CI, over http", () => {
    for (const appEnv of ["local", "ci"] as const) {
      const origins = buildAuthOrigins({ appEnv });
      expect(origins.trustedOrigins).toEqual(LOCAL);
      expect(origins.baseURL).toBe("http://localhost:3000");
      expect(origins.secureCookies).toBe(false);
    }
  });

  it("on a preview trusts the deployment's own https origins and never localhost", () => {
    const origins = buildAuthOrigins({
      appEnv: "preview",
      vercelUrl: "nutrelia-abc123-team.vercel.app",
      vercelBranchUrl: "nutrelia-git-feat-team.vercel.app",
      vercelProjectProductionUrl: "nutrelia.vercel.app",
    });
    expect(origins.trustedOrigins).toEqual([
      "https://nutrelia.vercel.app",
      "https://nutrelia-git-feat-team.vercel.app",
      "https://nutrelia-abc123-team.vercel.app",
    ]);
    expect(origins.trustedOrigins.some((origin) => origin.includes("localhost"))).toBe(false);
    expect(origins.baseURL).toBe("https://nutrelia.vercel.app");
    expect(origins.secureCookies).toBe(true);
  });

  it("falls back from the production alias to the branch alias to the deployment URL", () => {
    expect(
      buildAuthOrigins({
        appEnv: "preview",
        vercelBranchUrl: "b.vercel.app",
        vercelUrl: "d.vercel.app",
      }).baseURL,
    ).toBe("https://b.vercel.app");
    expect(buildAuthOrigins({ appEnv: "preview", vercelUrl: "d.vercel.app" }).baseURL).toBe(
      "https://d.vercel.app",
    );
  });

  it("fails closed on a preview with no usable host: nothing is trusted", () => {
    const origins = buildAuthOrigins({ appEnv: "preview" });
    expect(origins.trustedOrigins).toEqual([]);
  });

  it("keeps the session cookie Secure on a preview that has no usable host (SEC-02)", () => {
    for (const input of [
      { appEnv: "preview" as const },
      { appEnv: "preview" as const, vercelUrl: "not a host" },
    ]) {
      const origins = buildAuthOrigins(input);
      expect(origins.baseURL).toBe("http://localhost:3000");
      expect(origins.secureCookies).toBe(true);
    }
  });

  it("lists each origin once", () => {
    const origins = buildAuthOrigins({
      appEnv: "preview",
      vercelUrl: "same.vercel.app",
      vercelBranchUrl: "same.vercel.app",
    });
    expect(origins.trustedOrigins).toEqual(["https://same.vercel.app"]);
  });

  it("lower-cases and trims a host", () => {
    expect(
      buildAuthOrigins({ appEnv: "preview", vercelUrl: "  App.Vercel.App " }).trustedOrigins,
    ).toEqual(["https://app.vercel.app"]);
  });

  it.each([
    "https://evil.example",
    "evil.example/path",
    "*.vercel.app",
    "a.vercel.app,b.vercel.app",
    "evil.example evil2.example",
    "-bad.example",
    "a..b",
    "",
    "   ",
  ])("drops the malformed host %j instead of repairing it", (value) => {
    expect(buildAuthOrigins({ appEnv: "preview", vercelUrl: value }).trustedOrigins).toEqual([]);
  });

  it("never produces a wildcard origin", () => {
    const origins = buildAuthOrigins({ appEnv: "preview", vercelUrl: "*.vercel.app" });
    expect(origins.trustedOrigins.join(",")).not.toContain("*");
  });

  it("keeps a port on a host", () => {
    expect(
      buildAuthOrigins({ appEnv: "preview", vercelUrl: "host.example:8443" }).trustedOrigins,
    ).toEqual(["https://host.example:8443"]);
  });
});
