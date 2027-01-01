// QA's independent oracle for NUT-107 / STORY-02.12 (UX 4.5 R-1, C58, C60). Typed from the Jira
// acceptance criteria and the UX spec, never read from the code under test: a changed word or a
// changed label in the product must fail visibly here.

/** The one line an all-required auth form shows (AC-3). ASCII full stop, no trailing space. */
export const LINE = "All fields are required.";

/** The labels of the required inputs, in DOM order (ux-spec SCR-02, SCR-04 field tables). */
export const REGISTER_LABELS = ["User ID", "Email", "Date of birth", "Password"] as const;
export const LOGIN_LABELS = ["User ID or email", "Password"] as const;

/**
 * The consent tick box of sign-up (NUT-119, UX 4.9.2): a required control too, but not an input,
 * so it is listed apart from the inputs. It comes after the password.
 */
export const CONSENT_LABEL = "I agree to how Nutrelia uses my data.";
export const CONSENT_ERROR = "Please tick the box to agree to how we use your data.";

/** The six empty or invalid field messages of UX 4.4 that AC-5 says stay unchanged. */
export const MESSAGES_4_4 = {
  username: "Use 3 to 20 letters, numbers or underscores.",
  email: "Enter an email like name@example.com.",
  password: "Use at least 8 characters with a letter and a number.",
  dateOfBirth: "Enter a valid date of birth.",
  identifier: "Enter your User ID or email.",
  loginPassword: "Enter your password.",
} as const;

/** Roles that make a region live (AC-3: the line is not a live region or an alert). */
export const LIVE_ROLES = ["alert", "status", "log", "marquee", "timer", "alertdialog"] as const;

/** The element tags of the opening tag in `html`, or an empty string. */
export function firstTag(html: string, tag: string): string {
  return new RegExp(`<${tag}\\b[^>]*>`).exec(html)?.[0] ?? "";
}

/** The text of `html` with tags removed, for "no asterisk anywhere" checks. */
export function visibleText(html: string): string {
  return html
    .replaceAll(/<[^>]+>/g, " ")
    .replaceAll(/\s+/g, " ")
    .trim();
}
