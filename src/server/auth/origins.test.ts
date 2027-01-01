import { describe, expect, it } from "vitest";
import { APP_ENVS } from "@/server/config/env-schema";
import { buildAuthOrigins } from "./origins";

// AC-9 (trusted origins table): exact origins only, never a wildcard; a preview never trusts
// localhost; a malformed Vercel value is dropped, not repaired; the cookie scheme follows the origin.

const LOCAL = ["http://localhost:3000", "http://localhost:3100"];

// DEF-050 (ADR-002 amendment 2027-01-01, architecture section 8 "Auth base URL and link origin"):
// one placeholder host per variable, so the output shows which one was used.
const DEPLOY_ORIGIN = "https://deploy-p1.example.test";
const BRANCH_ORIGIN = "https://branch-p1.example.test";
const ALL_HOSTS = {
  vercelUrl: "deploy-p1.example.test",
  vercelBranchUrl: "branch-p1.example.test",
  vercelProjectProductionUrl: "prod-p1.example.test",
} as const;
const PRODUCTION_ONLY = {
  vercelProjectProductionUrl: ALL_HOSTS.vercelProjectProductionUrl,
} as const;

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
      "https://nutrelia-git-feat-team.vercel.app",
      "https://nutrelia-abc123-team.vercel.app",
    ]);
    expect(origins.trustedOrigins.some((origin) => origin.includes("localhost"))).toBe(false);
    expect(origins.baseURL).toBe("https://nutrelia-git-feat-team.vercel.app");
    expect(origins.secureCookies).toBe(true);
  });

  it("falls back from the branch alias to the deployment URL", () => {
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

describe("buildAuthOrigins never reads the Production alias (DEF-050)", () => {
  it("U1 prefers the branch alias to the deployment URL on a preview", () => {
    const origins = buildAuthOrigins({ appEnv: "preview", ...ALL_HOSTS });
    expect(origins.baseURL).toBe(BRANCH_ORIGIN);
    expect(origins.trustedOrigins).toEqual([BRANCH_ORIGIN, DEPLOY_ORIGIN]);
    expect(origins.secureCookies).toBe(true);
    expect(JSON.stringify(origins)).not.toContain("prod-p1");
  });

  it("U2 uses the deployment URL on a preview with no branch alias", () => {
    const origins = buildAuthOrigins({
      appEnv: "preview",
      vercelUrl: ALL_HOSTS.vercelUrl,
      ...PRODUCTION_ONLY,
    });
    expect(origins.baseURL).toBe(DEPLOY_ORIGIN);
    expect(origins.trustedOrigins).toEqual([DEPLOY_ORIGIN]);
    expect(JSON.stringify(origins)).not.toContain("prod-p1");
  });

  it("U3 trusts nothing on a preview that has the Production alias only", () => {
    const origins = buildAuthOrigins({ appEnv: "preview", ...PRODUCTION_ONLY });
    expect(origins.baseURL).toBe("http://localhost:3000");
    expect(origins.trustedOrigins).toEqual([]);
    expect(origins.secureCookies).toBe(true);
    expect(JSON.stringify(origins)).not.toContain("prod-p1");
  });

  it("U4 drops a malformed branch alias and uses the deployment URL", () => {
    const origins = buildAuthOrigins({
      appEnv: "preview",
      ...ALL_HOSTS,
      vercelBranchUrl: "branch p1.example.test",
    });
    expect(origins.baseURL).toBe(DEPLOY_ORIGIN);
    expect(origins.trustedOrigins).toEqual([DEPLOY_ORIGIN]);
    expect(JSON.stringify(origins)).not.toContain("prod-p1");
  });

  it.each(["", "   "])(
    "U4b an empty branch alias %j falls back to the deployment URL",
    (branch) => {
      const origins = buildAuthOrigins({
        appEnv: "preview",
        ...ALL_HOSTS,
        vercelBranchUrl: branch,
      });
      expect(origins.baseURL).toBe(DEPLOY_ORIGIN);
      expect(origins.trustedOrigins).toEqual([DEPLOY_ORIGIN]);
      expect(JSON.stringify(origins)).not.toContain("prod-p1");
    },
  );

  it.each(APP_ENVS)("U5 takes the branch alias in %s when all three are set", (appEnv) => {
    const origins = buildAuthOrigins({ appEnv, ...ALL_HOSTS });
    const localOrigins = appEnv === "preview" ? [] : LOCAL;
    expect(origins.baseURL).toBe(BRANCH_ORIGIN);
    expect(origins.trustedOrigins).toEqual([BRANCH_ORIGIN, DEPLOY_ORIGIN, ...localOrigins]);
    expect(JSON.stringify(origins)).not.toContain("prod-p1");
  });

  it.each(["local", "ci"] as const)(
    "U6 stays on localhost in %s when only the Production alias is set",
    (appEnv) => {
      const origins = buildAuthOrigins({ appEnv, ...PRODUCTION_ONLY });
      expect(origins.baseURL).toBe("http://localhost:3000");
      expect(origins.trustedOrigins).toEqual(LOCAL);
      expect(origins.secureCookies).toBe(false);
      expect(JSON.stringify(origins)).not.toContain("prod-p1");
    },
  );
});
