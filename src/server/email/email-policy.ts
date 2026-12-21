import "server-only";
import type { Env } from "@/server/config/env";
import type { APP_ENVS } from "@/server/config/env-schema";

type EmailSettings = Pick<Env, "APP_ENV" | "EMAIL_TRANSPORT">;

/**
 * Environments in which a test mailbox may exist at all, like `GALLERY_ENVS` for the component
 * gallery. Production must never be added: from S2 the mailbox holds live verification and reset
 * links.
 */
const MAILBOX_ENVS: ReadonlySet<string> = new Set<(typeof APP_ENVS)[number]>([
  "local",
  "ci",
  "preview",
]);

/**
 * Whether every message is also copied to the outbox so testers can open links sent to made-up
 * addresses (AC-3). Only the preview does it, and only when the transport is not already the
 * outbox: that transport writes the row itself, so a second writer would duplicate it.
 */
export function copiesToOutbox(env: EmailSettings): boolean {
  return env.APP_ENV === "preview" && env.EMAIL_TRANSPORT === "resend";
}

/**
 * Whether `/dev/outbox` exists: the outbox transport (local, CI) or the preview (AC-4, AC-5).
 * Everywhere else it answers 404 like an unknown URL.
 */
export function isMailboxOpen(env: EmailSettings): boolean {
  if (!MAILBOX_ENVS.has(env.APP_ENV)) return false;
  return env.EMAIL_TRANSPORT === "outbox" || env.APP_ENV === "preview";
}

// --- Synthetic recipients (C45, NUT-98 AC-1) -------------------------------------------------------

/** Registrable domains the IANA reserves for documentation (RFC 2606); their subdomains count too. */
const RESERVED_DOMAINS: readonly string[] = ["example.com", "example.net", "example.org"];
/** Top-level names no registry will ever delegate (RFC 2606, RFC 6761). */
const RESERVED_TLDS: ReadonlySet<string> = new Set(["test", "example", "invalid", "localhost"]);
/** The provider's test inbox: it accepts mail for these four names only (A-ARCH-08). */
const SINK_DOMAIN = "resend.dev";
/**
 * `delivered`, `bounced`, `complained` or `suppressed`, optionally one `+` and a label (architecture
 * section 8 "Sink label rule"). The label is non-empty, holds `a-z 0-9 _ - +` and dots between
 * groups only, so a dot never starts or ends it and two dots never touch (RFC 5321 dot-atom). The
 * input is already lower-cased and ASCII when this runs.
 */
const SINK_LOCAL_PATTERN =
  /^(?:delivered|bounced|complained|suppressed)(?:\+[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*)?$/;
/** RFC 5321 section 4.5.3.1.1: the most characters a local part may hold. */
const MAX_LOCAL_PART_LENGTH = 64;
/** RFC 5321 section 4.5.3.1.3 (as corrected in errata): the most characters an address may hold. */
const MAX_ADDRESS_LENGTH = 254;
/**
 * Every character must be visible ASCII. This refuses whitespace and control characters (the
 * predicate does not trim), and it must run before the lower-casing because `toLowerCase` maps
 * U+212A KELVIN SIGN to `k`, which would turn a look-alike into a match.
 */
const VISIBLE_ASCII = /^[\u0021-\u007e]+$/;
/** One DNS label as the rules need it: letters, digits and hyphens, never empty. */
const DOMAIN_LABEL = /^[a-z0-9-]+$/;

/** Splits a lower-cased address at its single `@`; `undefined` when it has none or more than one. */
function splitAddress(address: string): { local: string; domain: string } | undefined {
  const at = address.indexOf("@");
  if (at < 1 || at !== address.lastIndexOf("@")) return undefined;
  const domain = address.slice(at + 1);
  return domain === "" ? undefined : { local: address.slice(0, at), domain };
}

/** The address as a lower-cased local part and a domain of valid labels, or `undefined`. */
function parseAddress(input: unknown): { local: string; domain: string } | undefined {
  if (typeof input !== "string" || input.length > MAX_ADDRESS_LENGTH) return undefined;
  if (!VISIBLE_ASCII.test(input)) return undefined;
  const parts = splitAddress(input.toLowerCase());
  if (parts === undefined) return undefined;
  // A trailing dot, a leading dot or an empty label gives an empty string here: fail closed.
  return parts.domain.split(".").every((label) => DOMAIN_LABEL.test(label)) ? parts : undefined;
}

function isSinkAddress(local: string, domain: string): boolean {
  return (
    domain === SINK_DOMAIN &&
    local.length <= MAX_LOCAL_PART_LENGTH &&
    SINK_LOCAL_PATTERN.test(local)
  );
}

/**
 * Whether the address is a made-up one: a reserved documentation domain (or a subdomain), a domain
 * under a reserved TLD, or one of the provider's test sinks. It is the single place that decides
 * this, so the sender, the mailbox page and the register action cannot disagree (architecture
 * section 8 "Preview outbox: synthetic recipients only").
 *
 * Pure and fail closed: anything that does not match is real-looking. `example.*` is deliberately
 * not a pattern, because `example.co.uk` is registrable. The input is not trimmed, a bare reserved
 * name (`a@test`) and a trailing dot are false, and a value that is not a string is false and never
 * throws, because callers outside the type system (a database row, a form) reach it too.
 */
export function isSyntheticRecipient(address: unknown): boolean {
  const parts = parseAddress(address);
  if (parts === undefined) return false;
  const { local, domain } = parts;
  if (isSinkAddress(local, domain)) return true;
  const labels = domain.split(".");
  if (labels.length >= 2 && RESERVED_TLDS.has(labels[labels.length - 1] ?? "")) return true;
  return RESERVED_DOMAINS.some(
    (reserved) => domain === reserved || domain.endsWith(`.${reserved}`),
  );
}

/**
 * Whether the address is one of the provider's test sinks (`delivered`, `bounced`, `complained`,
 * `suppressed` at `resend.dev`). On the preview only these may be sent through Resend; a reserved
 * domain goes to the outbox alone, because sending to it would only bounce and hurt the sender's
 * reputation.
 */
export function isResendTestSink(address: unknown): boolean {
  const parts = parseAddress(address);
  return parts !== undefined && isSinkAddress(parts.local, parts.domain);
}
