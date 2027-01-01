import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { AppError } from "@/lib/errors";
import { loginPath, PATHNAME_HEADER } from "@/lib/safe-next";
import messages from "@/messages/en.json";
import { getAuth } from "./auth";

// Deny by default (architecture section 8): every page under `(app)` and every action or route
// that is not public calls one of these first, and nothing here returns a user unless the database
// holds a live session for the cookie. A missing, forged, expired, revoked or orphaned cookie all
// look the same: there is no session. An error while reading the session is not a pass: it
// propagates, and the page or action fails instead of showing anything.

export type UserRole = "USER" | "ADMIN";

/** The signed-in person, without anything secret (no token, no password, no hash). */
export interface SessionUser {
  readonly id: string;
  /** The User ID as typed ("Sana_01"): shown in the shell. */
  readonly displayUsername: string;
  /** The lower-case form the database keys on. */
  readonly username: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly role: UserRole;
}

/** The role comes from the database; anything unexpected gets the lower one (least privilege). */
function toRole(value: unknown): UserRole {
  return value === "ADMIN" ? "ADMIN" : "USER";
}

/**
 * The current session's user, or `null` for a guest. Cached for the request, so the layout and the
 * page that both ask cost one database read. Does no redirect: the sign-in pages use it to send a
 * signed-in visitor away before any form renders.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (session === null) return null;
  const { user } = session;
  return {
    id: user.id,
    displayUsername: user.displayUsername ?? user.name,
    username: user.username ?? user.displayUsername ?? user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    role: toRole(user.role),
  };
});

/**
 * For pages and layouts: a guest is redirected (HTTP 307) to `/login?next=<requested path>`. The
 * `redirect` is thrown before any HTML streams, so the response is the redirect itself, with no
 * content. A layout does not run again on a client-side navigation, so every page under `(app)`
 * calls this too (NUT-15 review SEC-04).
 */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (user !== null) return user;
  const requested = (await headers()).get(PATHNAME_HEADER) ?? undefined;
  return redirect(loginPath(requested));
}

/**
 * For Server Actions and route handlers: a guest is an `UNAUTHENTICATED` error, which the action
 * turns into its `Result`. A redirect would be the wrong answer for a `fetch`.
 */
export async function requireActionUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (user !== null) return user;
  throw new AppError("UNAUTHENTICATED", "A signed-in session is required.");
}

/**
 * EAC-1 (AUTH-03): the session must belong to a person who verified their email.
 * `UNAUTHENTICATED` without a session, `EMAIL_UNVERIFIED` (HTTP 403) with one that has not verified.
 *
 * EVERY Server Action or route handler that writes a diary row calls this before it writes (C75: the
 * first diary-writing story also carries the end-to-end test). `emailVerified` comes from the
 * database session on each request, so a confirmation takes effect at once.
 */
export async function requireVerifiedUser(): Promise<SessionUser> {
  const user = await requireActionUser();
  if (!user.emailVerified) {
    throw new AppError("EMAIL_UNVERIFIED", messages.Auth.verification.errors.emailUnverified);
  }
  return user;
}
