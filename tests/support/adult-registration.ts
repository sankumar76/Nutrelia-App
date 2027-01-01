// Test helper (NUT-19): a direct `auth.api.signUpEmail` call is refused unless it runs inside a
// registration context (architecture section 8, "Sign-up and sign-in surface" rule 2). Tests that
// need an account without going through `registerAction` open the context with a synthetic adult
// date. The module is imported on each call, so it is the same instance as the `auth` module a test
// loaded after `vi.resetModules()` (the context is a module-level `AsyncLocalStorage`).

/** A synthetic date of birth. Never a real person's. */
export const ADULT_DATE_OF_BIRTH = "1990-01-01";
/** The fixed "today" the helper passes; any date after 2008-01-01 makes the date above an adult one. */
export const ADULT_TODAY = "2026-12-18";

/** The consent such an account records (NUT-119): a synthetic version and instant. */
export const ADULT_CONSENT = {
  consentVersion: "test-draft-1",
  consentAt: new Date("2026-12-18T00:00:00.000Z"),
} as const;

export async function asAdultRegistration<T>(work: () => Promise<T>): Promise<T> {
  const { runAsAdultRegistration } = await import("../../src/server/auth/registration");
  return runAsAdultRegistration(ADULT_DATE_OF_BIRTH, ADULT_TODAY, ADULT_CONSENT, work);
}
