/**
 * A value for `BETTER_AUTH_SECRET` in tests. It is not a secret: it only has to be long enough to
 * pass the environment check (32 characters or more). Never use it outside tests.
 */
export const TEST_AUTH_SECRET = "test-only-auth-secret-not-a-real-secret-0000";
