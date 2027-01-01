/**
 * The version of the consent and privacy notice a person agrees to at sign-up (A-01, NFR-14,
 * architecture section 8 "Consent integrity"). It is stored with the account in
 * `app_user.consent_version` and printed on `/privacy`. Bump it when the text changes materially.
 * It keeps `-draft-` until Santhosh approves the wording (PRD section 12.1, G8 condition).
 */
export const CONSENT_VERSION = "2026-12-draft-1";
