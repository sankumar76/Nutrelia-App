// Files that code reads from disk at run time, and the routes that need them. Next.js only ships
// files it can see in an `import`, so each one is listed for tracing (`outputFileTracingIncludes`
// in next.config.ts) and `scripts/check-build-trace.ts` checks the build output after `next build`.
// A route that runs a password-setting action (register today; reset and change later) adds itself
// here, so the list lives in one place. No imports: both Next.js and plain Node load this file.

export const COMMON_PASSWORDS_FILE = "data/auth/common-passwords.txt";

/** Route (as in `outputFileTracingIncludes`) -> files, relative to the project root. */
export const TRACED_FILES: Readonly<Record<string, readonly string[]>> = {
  "/register": [COMMON_PASSWORDS_FILE],
};
