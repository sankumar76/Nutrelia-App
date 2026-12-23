// The `/dev/*` key gate in the e2e suite (NUT-98 AC-6, C46). The main server runs `APP_ENV=ci` with no
// key, so the gate is off and the existing specs are unchanged. A server started with
// `APP_ENV=preview` must have a key (the env schema refuses to boot without one), so every helper
// that starts one fills this labelled constant in. It is not a secret and never a real key.

/** 43 or more characters, the schema minimum. Test servers only; never use it anywhere else. */
export const E2E_DEV_PAGES_KEY = "e2e-only-dev-pages-key-not-a-real-key-0123456789ab";

/** `Authorization: Basic ...` for the gate: the user part is ignored, the password is the key. */
export function devPagesAuthorization(key: string = E2E_DEV_PAGES_KEY): string {
  return `Basic ${Buffer.from(`e2e:${key}`, "utf8").toString("base64")}`;
}

/** The header as an object, for `request.get(url, { headers })` and `context.setExtraHTTPHeaders`. */
export function devPagesHeaders(key: string = E2E_DEV_PAGES_KEY): Record<string, string> {
  return { authorization: devPagesAuthorization(key) };
}

/**
 * Adds the e2e key to a server environment that starts a preview and sets no `DEV_PAGES_KEY` of its
 * own. A spec that passes the name itself (even as `undefined`, to test a refused boot) keeps its value.
 */
export function withPreviewDevKey<T extends Readonly<Record<string, string | undefined>>>(
  env: T,
): T & { DEV_PAGES_KEY?: string | undefined } {
  if (env["APP_ENV"] !== "preview" || Object.hasOwn(env, "DEV_PAGES_KEY")) return env;
  return { ...env, DEV_PAGES_KEY: E2E_DEV_PAGES_KEY };
}
