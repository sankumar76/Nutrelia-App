import type { AppEnv } from "@/server/config/env-schema";

// Pure: no I/O and no `server-only`, so it is unit-tested with plain objects.

/** The inputs: the deployment's host names (no scheme) from Vercel's system variables. */
export interface OriginInput {
  readonly appEnv: AppEnv;
  readonly vercelUrl?: string | undefined;
  readonly vercelBranchUrl?: string | undefined;
  /**
   * Not read by any v1.0 environment (ADR-002 amendment 2027-01-01, DEF-050); the only host of the
   * future `production` row.
   */
  readonly vercelProjectProductionUrl?: string | undefined;
}

export interface AuthOrigins {
  /** The origin Better Auth treats as its own. Decides the cookie scheme. */
  readonly baseURL: string;
  /** Exact origins, never a wildcard (ADR-002). */
  readonly trustedOrigins: readonly string[];
  /**
   * Cookies get `Secure` (and the `__Secure-` prefix) when the origin is HTTPS, and always on a
   * preview, which is served over HTTPS whatever the host fallback says (SEC-02: a missing Vercel
   * host must not turn the flag off).
   */
  readonly secureCookies: boolean;
}

/** Ports of `npm run dev` and of the Playwright server (playwright.config.ts). */
const LOCAL_ORIGINS = ["http://localhost:3000", "http://localhost:3100"] as const;

/** The deployment's own hosts in order of preference. A new `APP_ENV` must add its row. */
const HOST_ORDER: Readonly<Record<AppEnv, readonly ("branch" | "deployment")[]>> = {
  local: ["branch", "deployment"],
  ci: ["branch", "deployment"],
  preview: ["branch", "deployment"],
};

/** A plain DNS host name, optionally with a port: no scheme, path, space, comma or wildcard. */
const HOST = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*(?::\d{1,5})?$/;

function toOrigin(host: string | undefined): string | undefined {
  const normalised = host?.trim().toLowerCase();
  return normalised !== undefined && HOST.test(normalised) ? `https://${normalised}` : undefined;
}

/**
 * Builds the origin settings from Vercel's system variables (ADR-002, architecture section 8).
 * A malformed value is dropped, never repaired. With no usable branch or deployment host on a
 * preview (the Production variable does not count) the list is empty, which fails closed. Local
 * development and CI add the two localhost origins; a preview never does.
 */
export function buildAuthOrigins(input: OriginInput): AuthOrigins {
  const hosts = { branch: input.vercelBranchUrl, deployment: input.vercelUrl };
  const hosted = HOST_ORDER[input.appEnv]
    .map((source) => toOrigin(hosts[source]))
    .filter((origin): origin is string => origin !== undefined);
  const local = input.appEnv === "preview" ? [] : LOCAL_ORIGINS;
  const trustedOrigins = [...new Set([...hosted, ...local])];

  // The first hosted origin wins: the branch alias, else the deployment URL, never the Production
  // alias, which Vercel sets on previews too and where nothing is deployed (DEF-050).
  const baseURL = hosted[0] ?? LOCAL_ORIGINS[0];
  const secureCookies = input.appEnv === "preview" || baseURL.startsWith("https://");
  return { baseURL, trustedOrigins, secureCookies };
}
