/**
 * A value for `BETTER_AUTH_SECRET` in tests. It is not a secret: it only has to be long enough to
 * pass the environment check (32 characters or more). Never use it outside tests.
 */
export const TEST_AUTH_SECRET = "test-only-auth-secret-not-a-real-secret-0000";

/**
 * A value for `RATE_LIMIT_HMAC_SECRET` in tests. Not a secret either, and deliberately different
 * from `TEST_AUTH_SECRET`, because the environment refuses two equal values (key separation).
 */
export const TEST_RATE_LIMIT_SECRET = "test-only-rate-limit-secret-not-a-real-secret-1111";
