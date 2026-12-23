import type { AppEnv } from "./env-schema.ts";

// What the `/dev/*` gate in `src/proxy.ts` needs from the environment, in a file with no Zod import:
// the proxy runs on every request and must not load the schema library for it (NUT-98 PRF-03).
// `env-schema.ts` re-exports everything here, so callers keep importing from one place. The relative
// `.ts` path keeps this loadable by plain Node (`scripts/vercel-build.ts`), like `env-schema.ts`.

/**
 * Shortest `DEV_PAGES_KEY`: 43 characters, the length of 32 random bytes in base64 (C46,
 * architecture section 8 "Developer pages"; generate with `openssl rand -base64 32`). The schema
 * checks the length only, not the entropy; the gate treats a shorter key as unset (NUT-98 SEC-01).
 */
export const MIN_DEV_PAGES_KEY_LENGTH = 43;

/**
 * Which environments are hosted, where other people can reach the app. One entry per environment,
 * so adding a value to `APP_ENVS` fails to compile until it is classified here. The throttle
 * relaxes its rules only where this says `false` (`local` and `ci`): a loopback or missing client
 * address is not keyed, and the hosted daily sign-up cap is off (NUT-97 QLT-04, SEC-01).
 */
const HOSTED: Readonly<Record<AppEnv, boolean>> = { local: false, ci: false, preview: true };

/**
 * True for an environment other people can reach; see `HOSTED`. It fails closed: a value that is not
 * in the map (a new environment added without being classified, a cast, or an unset variable) counts
 * as hosted, so the throttle keeps its strict rules (NUT-97 SEC-09) and the `/dev/*` gate stays shut
 * (C46). It takes the raw string, because `src/proxy.ts` reads `process.env` without parsing it.
 */
export function isHostedEnv(appEnv: string | undefined): boolean {
  const relaxed = Object.entries(HOSTED).some(([name, hosted]) => name === appEnv && !hosted);
  return !relaxed;
}

/** Trimmed and lower-cased, as in `scripts/vercel-build.ts` (a local copy: `src/` never imports from `scripts/`). */
function normalise(value: string | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/**
 * True for a Vercel deployment, whatever `APP_ENV` says (NUT-98 SEC-02, architecture section 8 "Hosted
 * signal"): `VERCEL` is set and `VERCEL_ENV` is not `development`. An unset, empty or unknown
 * `VERCEL_ENV` counts as a deployment, which fails closed; `development` is left out because
 * `vercel dev` and `vercel env pull` set it on a developer's machine. Pure: it reads only `source`.
 */
export function isVercelDeployment(source: Readonly<Record<string, string | undefined>>): boolean {
  return normalise(source["VERCEL"]) !== "" && normalise(source["VERCEL_ENV"]) !== "development";
}

/**
 * What the gate needs, read leniently from a raw source: the key as set and whether the environment
 * is hosted: by `APP_ENV`, or because this is a Vercel deployment (SEC-02), so a wrong `APP_ENV` cannot
 * open the pages. It does not validate (the server refuses to boot on an invalid environment,
 * `instrumentation.ts`), so a request does not parse the whole schema, and it fails closed: an unknown
 * or unset `APP_ENV` is hosted (C46). The proxy passes `process.env` here, so `APP_ENV` is read
 * through the env files only.
 */
export function devPagesGateConfig(source: Readonly<Record<string, string | undefined>>): {
  readonly key: string | undefined;
  readonly hosted: boolean;
} {
  return {
    key: source["DEV_PAGES_KEY"],
    hosted: isHostedEnv(source["APP_ENV"]) || isVercelDeployment(source),
  };
}
