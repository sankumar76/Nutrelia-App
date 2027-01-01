// Email verification (AUTH-03, architecture section 8 "Email verification"). The resend cooldown is a
// rate limit and lives in `rate-limits.ts` with the others.

const HOUR_SECONDS = 60 * 60;

/** Life of a verification link: 24 hours (PRD AUTH-03). It becomes the JWT `exp` of the token. */
export const VERIFICATION_LINK_SECONDS = 24 * HOUR_SECONDS;

/** The page a verification link opens; the token travels in the URL fragment. */
export const VERIFY_EMAIL_PATH = "/verify-email";
