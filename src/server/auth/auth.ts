import "server-only";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { username } from "better-auth/plugins";
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  USERNAME_PATTERN,
} from "@/lib/contracts/auth-fields";
import { VERIFICATION_LINK_SECONDS } from "@/config/verification";
import { getDb } from "@/server/db";
import { getEnv } from "@/server/config/env";
import { buildVerificationMail } from "@/server/email/verification-mail";
import { sendAfterResponse } from "@/server/services/mail-delivery";
import { hashPassword, verifyPassword } from "./argon2";
import { buildAuthOrigins } from "./origins";
import { registrationDatabaseHooks, withTransactionScope } from "./registration";

// Better Auth 1.7.30, pinned in package.json (ADR-002, STORY-02.01). It is used as a library behind
// our Server Actions and is never mounted as an HTTP handler: there is no `src/app/api/auth` route,
// so every `/api/auth/*` path answers 404 and the common-password list, the User ID rule and the
// uniform sign-up responses cannot be bypassed (architecture section 8, "Sign-up and sign-in surface").

/** Session life: 24 hours, fixed (ADR-002). Not extended by use, see `disableSessionRefresh`. */
const SESSION_SECONDS = 24 * 60 * 60;

// Longer than the 40-line guideline (coding standards section 1) by design: it is one declarative
// option object, each block commented with its reason, and splitting it would hide the library's
// inferred types (the extra user fields) behind casts.
function createAuth() {
  const env = getEnv();
  const origins = buildAuthOrigins({
    appEnv: env.APP_ENV,
    vercelUrl: env.VERCEL_URL,
    vercelBranchUrl: env.VERCEL_BRANCH_URL,
    vercelProjectProductionUrl: env.VERCEL_PROJECT_PRODUCTION_URL,
  });

  return betterAuth({
    appName: "Nutrelia",
    baseURL: origins.baseURL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [...origins.trustedOrigins],
    // `transaction: true`: the user, account and session inserts are one database transaction. Without
    // it (the default) a failure between them leaves a user with no password (architecture 5.1). The
    // client is wrapped so the `profile` hook below can write in that same transaction (NUT-19).
    database: prismaAdapter(withTransactionScope(getDb()), {
      provider: "postgresql",
      transaction: true,
    }),

    // The library limiter only ever runs in its HTTP router, which is not mounted. It is switched
    // off so every environment behaves the same; AUTH-06 (Sprint 2) is the only throttle.
    rateLimit: { enabled: false },
    // Its log lines can carry an email address or a database error with values. Our service logs
    // the outcome by code instead (src/server/services/auth-service.ts).
    logger: { disabled: true },
    telemetry: { enabled: false },

    user: {
      modelName: "appUser",
      // Privileged and later-story fields can never be set through the library's input
      // (`input: false`); the action also builds the sign-up body field by field.
      additionalFields: {
        role: { type: "string", required: false, defaultValue: "USER", input: false },
        status: { type: "string", required: false, defaultValue: "ACTIVE", input: false },
        deletionRequestedAt: { type: "date", required: false, input: false },
        deletionScheduledFor: { type: "date", required: false, input: false },
        consentVersion: { type: "string", required: false, input: false },
        consentAt: { type: "date", required: false, input: false },
        disclaimerAt: { type: "date", required: false, input: false },
      },
    },
    session: {
      modelName: "authSession",
      expiresIn: SESSION_SECONDS,
      // A fixed 24 hours from sign-up, not sliding: a Server Component cannot write the refreshed
      // cookie, so a sliding session would let the database and the cookie disagree.
      disableSessionRefresh: true,
    },
    account: { modelName: "authAccount" },
    // Reset links (STORY-02.04) are stored by identifier: only its hash is kept. A verification
    // token is a signed JWT and writes no row.
    verification: { modelName: "authVerification", storeIdentifier: "hashed" },

    emailAndPassword: {
      enabled: true,
      // Sign-in is allowed while unverified; food logging is blocked by `requireVerifiedUser()`.
      requireEmailVerification: false,
      // Sign-up never creates a session, and an email that already has an account gets the same
      // synthetic success after an Argon2id hash (AS-SM-02, D-013, NUT-117 AC-1).
      autoSignIn: false,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
      password: {
        hash: hashPassword,
        verify: ({ hash, password }) => verifyPassword(hash, password),
      },
    },

    emailVerification: {
      // Explicit: its default follows `requireEmailVerification`, so it would be off.
      sendOnSignUp: true,
      expiresIn: VERIFICATION_LINK_SECONDS,
      // A mailed link never acts as a login credential.
      autoSignInAfterVerification: false,
      // The library `url` is ignored: our link carries the token in the fragment (architecture
      // section 8 "Email verification" rule 2). The send happens after the response.
      sendVerificationEmail: ({ user, token }) => {
        sendAfterResponse(
          buildVerificationMail({ to: user.email, token, baseUrl: origins.baseURL }),
        );
        return Promise.resolve();
      },
    },

    advanced: {
      // Neither the IP address nor the user agent is stored (architecture 5.1, rule 4); the
      // `session.create.before` hook below empties the two columns as a second layer.
      ipAddress: { disableIpTracking: true },
      // `Secure` and the `__Secure-` prefix only on HTTPS; plain-http localhost cannot keep them.
      useSecureCookies: origins.secureCookies,
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
    },

    databaseHooks: {
      // 18+ (architecture section 5.1 rule 1, section 8 rule 2): no user outside a registration
      // context, and the `profile` row is written before commit, in the sign-up transaction.
      ...registrationDatabaseHooks,
      session: {
        create: {
          before: (session) =>
            Promise.resolve({ data: { ...session, ipAddress: null, userAgent: null } }),
        },
      },
    },

    plugins: [
      username({
        minUsernameLength: USERNAME_MIN_LENGTH,
        maxUsernameLength: USERNAME_MAX_LENGTH,
        usernameValidator: (value) => USERNAME_PATTERN.test(value),
      }),
      // Must be last: it copies the cookies Better Auth sets into the Next.js response.
      nextCookies(),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;

let instance: Auth | undefined;

/**
 * The one Better Auth instance, created on first use (never at import, so `next build` needs no
 * database or secret, like `getDb()`).
 */
export function getAuth(): Auth {
  instance ??= createAuth();
  return instance;
}
