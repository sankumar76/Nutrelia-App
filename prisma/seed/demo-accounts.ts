import { randomUUID } from "node:crypto";
import type { PrismaClient } from "../../src/generated/prisma/client.ts";
import { hashPassword, verifyPassword } from "../../src/server/auth/argon2-core.ts";
import type { AppEnv, EnvSource } from "../../src/server/config/env-schema.ts";

// The two demo accounts of the preview (NUT-18 AC-8, D-005): made-up IDs, emails on `example.test`,
// one shared password from `PREVIEW_DEMO_PASSWORD`, set by the delivery lead in the Vercel Preview
// environment and never written down. The password is never logged or printed.

export const DEMO_PASSWORD_VARIABLE = "PREVIEW_DEMO_PASSWORD";

export const DEMO_ACCOUNTS = [
  { username: "demo_one", email: "demo1@example.test" },
  { username: "demo_two", email: "demo2@example.test" },
] as const;

type DemoAccount = (typeof DEMO_ACCOUNTS)[number];

/** The password rules of sign-up: a demo account that nobody could log in to is not created. */
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

export type DemoPassword =
  | { readonly kind: "use"; readonly password: string }
  | { readonly kind: "skip"; readonly message: string }
  | { readonly kind: "fail"; readonly message: string };

/**
 * What to do about the demo password (PO ruling 14728, rule b). Missing or blank: on `preview` the
 * seed fails, so a preview never ships without its demo accounts unnoticed; on `local` and `ci` the
 * accounts are skipped, so the CI e2e job needs no secret. A value that cannot be a valid password
 * fails everywhere. Messages name the variable and never a value.
 */
export function resolveDemoPassword(env: EnvSource, appEnv: AppEnv): DemoPassword {
  const value = env[DEMO_PASSWORD_VARIABLE];
  if (value === undefined || value.trim() === "") {
    if (appEnv === "preview") {
      return {
        kind: "fail",
        message: `Seed stopped: ${DEMO_PASSWORD_VARIABLE} is missing. Set it in the Vercel Preview environment.`,
      };
    }
    return {
      kind: "skip",
      message: `Seed: ${DEMO_PASSWORD_VARIABLE} is not set, so the demo accounts are skipped.`,
    };
  }
  if (value.length < MIN_PASSWORD_LENGTH || value.length > MAX_PASSWORD_LENGTH) {
    return {
      kind: "fail",
      message:
        `Seed stopped: ${DEMO_PASSWORD_VARIABLE} must be ${String(MIN_PASSWORD_LENGTH)} to ` +
        `${String(MAX_PASSWORD_LENGTH)} characters.`,
    };
  }
  return { kind: "use", password: value };
}

type Outcome = "created" | "updated" | "unchanged" | "skipped";

/**
 * Creates or maintains one demo account. An account is "the demo account" only when the User ID and
 * the email both belong to the same user (rule d); anything else is somebody's real account and is
 * left alone. The seed owns the demo accounts' password (rule c): it is changed only when the stored
 * hash no longer verifies against the current value, so a second run changes nothing.
 */
async function seedAccount(
  db: PrismaClient,
  account: DemoAccount,
  password: string,
): Promise<Outcome> {
  const byName = await db.appUser.findUnique({
    where: { username: account.username },
    select: { id: true, accounts: { where: { providerId: "credential" } } },
  });
  const byEmail = await db.appUser.findUnique({
    where: { email: account.email },
    select: { id: true },
  });

  if (byName === null && byEmail === null) {
    const userId = randomUUID();
    const passwordHash = await hashPassword(password);
    await db.appUser.create({
      data: {
        id: userId,
        name: account.username,
        email: account.email,
        // Synthetic accounts: a seed-only exception to the sign-up rule `email_verified = false`
        // (rule a), so a demo person can use the features that need a verified email.
        emailVerified: true,
        username: account.username,
        displayUsername: account.username,
        accounts: {
          create: {
            id: randomUUID(),
            accountId: userId,
            providerId: "credential",
            password: passwordHash,
          },
        },
      },
    });
    return "created";
  }

  if (byName === null || byEmail === null || byName.id !== byEmail.id) return "skipped";

  const credential = byName.accounts.find((entry) => entry.accountId === byName.id);
  if (credential?.password && (await verifyPassword(credential.password, password))) {
    return "unchanged";
  }
  const passwordHash = await hashPassword(password);
  if (credential === undefined) {
    await db.authAccount.create({
      data: {
        id: randomUUID(),
        accountId: byName.id,
        providerId: "credential",
        userId: byName.id,
        password: passwordHash,
      },
    });
  } else {
    await db.authAccount.update({ where: { id: credential.id }, data: { password: passwordHash } });
  }
  return "updated";
}

/** Seeds both demo accounts, one line of output per outcome that needs attention. Idempotent. */
export async function seedDemoAccounts(db: PrismaClient, password: string): Promise<void> {
  const counts: Record<Outcome, number> = { created: 0, updated: 0, unchanged: 0, skipped: 0 };
  for (const account of DEMO_ACCOUNTS) {
    const outcome = await seedAccount(db, account, password);
    counts[outcome] += 1;
    if (outcome === "skipped") {
      console.log("demo account skipped: name or email already in use");
    }
  }
  console.log(
    `Seed: demo accounts created ${String(counts.created)}, password updated ` +
      `${String(counts.updated)}, unchanged ${String(counts.unchanged)}.`,
  );
}
