// Pure and free of `server-only`, like `env-schema.ts`: `scripts/vercel-build.ts` runs it in plain
// Node, so imports use relative `.ts` paths only (architecture section 9.2, rule 2).

/** The one `SENTRY_` name the contract reads (architecture section 8, S2 and S6). */
export const SENTRY_DSN_NAME = "SENTRY_DSN";

/** Name prefixes the SDK reads from the environment, compared case-insensitively (S6). */
const SENTRY_PREFIXES = ["SENTRY_", "NEXT_PUBLIC_SENTRY_"] as const;

/** A name that is safe to print: letters, digits and underscores only (no control characters). */
const PRINTABLE_NAME = /^[A-Za-z0-9_]+$/;

/** Printed in place of a name that is not safe to print, so a hostile name cannot forge a log line. */
const UNPRINTABLE_NAME = "(unprintable SENTRY_ name)";

function isForbidden(name: string): boolean {
  if (name === SENTRY_DSN_NAME) return false;
  const upper = name.toUpperCase();
  return SENTRY_PREFIXES.some((prefix) => upper.startsWith(prefix));
}

/**
 * Names of every variable that would widen the Sentry contract (architecture section 8, S6): any
 * name starting with `SENTRY_` or `NEXT_PUBLIC_SENTRY_` (prefix compared case-insensitively) except
 * the exact, upper-case name `SENTRY_DSN`. The value is never read, so an empty value is refused
 * like any other. An allow-list on purpose: a name that a later SDK starts to read is refused by
 * default, because tracing and Spotlight have no off switch in `init` and bypass `beforeSend`.
 */
export function forbiddenSentryVariables(source: Readonly<Record<string, unknown>>): string[] {
  const names = Object.entries(source)
    .filter(([name, value]) => value !== undefined && isForbidden(name))
    .map(([name]) => (PRINTABLE_NAME.test(name) ? name : UNPRINTABLE_NAME));
  return [...new Set(names)].sort();
}
