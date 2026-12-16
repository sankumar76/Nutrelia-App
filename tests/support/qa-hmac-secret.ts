/**
 * A second value for `RATE_LIMIT_HMAC_SECRET`, used by the NUT-97 QA tests to show that a key digest
 * changes with the secret. It is not a secret: it only has to be 32 or more characters long. Never
 * use it outside tests. Different from `TEST_AUTH_SECRET` and `TEST_RATE_LIMIT_SECRET`.
 */
export const QA_OTHER_HMAC_SECRET = "qa-97-other-hmac-constant-not-a-real-secret-2222";
