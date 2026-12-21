// Placeholder values for the NUT-116 QA specs (D-005: synthetic, none is a real person's value). They
// live in a file of their own on purpose: the Sentry SDK sends the source lines around each stack
// frame (`frameContextLines`), so a spec that wrote the values beside the code that throws would
// put them into the very envelope it inspects.
export const PLACEHOLDER_EMAIL = "user@example.test";
export const PLACEHOLDER_DOB = "2000-01-01";
export const PLACEHOLDER_PASSWORD = "PLACEHOLDER-NOT-A-SECRET-password-0001";
export const PLACEHOLDER_COOKIE = "session=PLACEHOLDER-NOT-A-SECRET-cookie-0002";
export const PLACEHOLDER_AUTH = "Bearer PLACEHOLDER-NOT-A-SECRET-header-0003";
export const PLACEHOLDER_IP = "203.0.113.5";
export const PLACEHOLDER_HANDLE = "Sana_Probe";
export const PLACEHOLDERS = [
  PLACEHOLDER_EMAIL,
  PLACEHOLDER_DOB,
  PLACEHOLDER_PASSWORD,
  PLACEHOLDER_COOKIE,
  PLACEHOLDER_AUTH,
  PLACEHOLDER_IP,
  PLACEHOLDER_HANDLE,
];
/** A synthetic project address on a reserved test domain; no real DSN anywhere. */
export const SYNTHETIC_DSN = "https://publickey@o0.ingest.example.test/1";
/** A commit hash of the shape a host gives. */
export const SHA = "0123456789abcdef0123456789abcdef01234567";
