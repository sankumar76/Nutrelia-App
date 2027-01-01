import "server-only";
import { createHash } from "node:crypto";
import { VERIFY_EMAIL_PATH } from "@/config/verification";
import { fragmentLink } from "@/lib/fragment-token";
import messages from "@/messages/en.json";
import type { EmailMessage } from "./email-sender";

export interface VerificationMailInput {
  readonly to: string;
  /** The library's signed token; it goes into the link's fragment and nowhere else. */
  readonly token: string;
  /**
   * `buildAuthOrigins().baseURL`: the branch alias, else the deployment URL, never the Production
   * alias.
   */
  readonly baseUrl: string;
}

/**
 * The verification mail (NUT-117 AC-2). The link is `<base URL>/verify-email#token=<token>`.
 *
 * The idempotency key (C43) is one value per logical message: the same token gives the same key, so
 * a retry cannot send twice, and a new token or body gives a new one. It is a SHA-256 digest of the
 * signed token, so it is opaque and holds neither the token nor the address.
 */
export function buildVerificationMail({ to, token, baseUrl }: VerificationMailInput): EmailMessage {
  const link = fragmentLink(baseUrl, VERIFY_EMAIL_PATH, token);
  const copy = messages.Email.verification;
  return {
    to,
    subject: copy.subject,
    // A function, so a `$` in the link can never be read as a replacement pattern.
    text: copy.body.replace("{link}", () => link),
    idempotencyKey: `verify/${createHash("sha256").update(token).digest("base64url")}`,
  };
}
