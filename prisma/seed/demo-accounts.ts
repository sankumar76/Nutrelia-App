import { randomUUID } from "node:crypto";
import { PASSWORD_MAX_LENGTH, meetsPasswordRules } from "../../src/lib/contracts/auth-fields.ts";
import type { PrismaClient } from "../../src/generated/prisma/client.ts";
import { hashPassword, verifyPassword } from "../../src/server/auth/argon2-core.ts";
import type { AppEnv, EnvSource } from "../../src/server/config/env-schema.ts";

// The two demo accounts of the preview (NUT-18 AC-8, D-005): made-up IDs, emails on `example.test`,
// one shared password from `PREVIEW_DEMO_PASSWORD`, set by the delivery lead in the Vercel Preview
// environment and never written down. The password is never logged or printed.

export const DEMO_PASSWORD_VARIABLE = "PREVIEW_DEMO_PASSWORD";

/**
 * The synthetic date of birth of both demo accounts (NUT-19 T5, D-005): a constant, so a second run
 * writes the same row and no clock can change it. It is an adult date for any date after 2008-01-01.
 */
export const DEMO_DATE_OF_BIRTH = "1990-01-01";

export const DEMO_ACCOUNTS = [
  { username: "demo_one", email: "demo1@example.test" },
  { username: "demo_two", email: "demo2@example.test" },
] as const;

type DemoAccount = (typeof DEMO_ACCOUNTS)[number];

/**
 * The demo IDs are public and there is no log-in throttle until AUTH-06 (SEC-04), so the shared demo
 * password must be a long generated one: the sign-up format rules (length, a letter, a number; the
 * same function sign-up uses) and at least this many characters.
 */
const DEMO_PASSWORD_MIN_LENGTH = 16;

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
  if (value.length < DEMO_PASSWORD_MIN_LENGTH || !meetsPasswordRules(value)) {
    return {
      kind: "fail",
      message:
        `Seed stopped: ${DEMO_PASSWORD_VARIABLE} must be ${String(DEMO_PASSWORD_MIN_LENGTH)} to ` +
        `${String(PASSWORD_MAX_LENGTH)} characters with a letter and a number.`,
    };
  }
  return { kind: "use", password: value };
}

type Outcome = "created" | "updated" | "unchanged" | "skipped";

/** The result of one account: what happened, and the user the seed owns (none when skipped). */
interface SeededAccount {
  readonly outcome: Outcome;
  readonly userId?: string;
}

/** Prisma reports a unique-index violation as `P2002`: another seed made the row first. */
function isUniqueViolation(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "P2002";
}

/** Creates a demo user with its credential account, verified (rule a), in one write. */
async function createDemoAccount(
  db: PrismaClient,
  account: DemoAccount,
  password: string,
): Promise<string> {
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
  return userId;
}

interface DemoUser {
  readonly id: string;
  readonly accounts: readonly {
    readonly id: string;
    readonly accountId: string;
    readonly password: string | null;
  }[];
}

/** Rule c: the password is replaced only when the stored hash no longer verifies the current value. */
async function refreshDemoPassword(
  db: PrismaClient,
  user: DemoUser,
  password: string,
): Promise<Outcome> {
  const credential = user.accounts.find((entry) => entry.accountId === user.id);
  if (credential?.password && (await verifyPassword(credential.password, password))) {
    return "unchanged";
  }
  const passwordHash = await hashPassword(password);
  if (credential === undefined) {
    await db.authAccount.create({
      data: {
        id: randomUUID(),
        accountId: user.id,
        providerId: "credential",
        userId: user.id,
        password: passwordHash,
      },
    });
  } else {
    await db.authAccount.update({ where: { id: credential.id }, data: { password: passwordHash } });
  }
  return "updated";
}

/**
 * Creates or maintains one demo account. An account is "the demo account" only when the User ID and
 * the email both belong to the same user (rule d); anything else is somebody's real account and is
 * left alone. The seed owns the demo accounts' password (rule c): it is changed only when the stored
 * hash no longer verifies against the current value, so a second run changes nothing. When another
 * seed creates the account between the lookup and the insert (QLT-02), the unique index refuses the
 * second insert; the lookup then runs once more and takes the "already there" path, so two builds
 * that overlap never fail.
 */
async function seedAccount(
  db: PrismaClient,
  account: DemoAccount,
  password: string,
  mayRetry = true,
): Promise<SeededAccount> {
  const byName = await db.appUser.findUnique({
    where: { username: account.username },
    select: { id: true, accounts: { where: { providerId: "credential" } } },
  });
  const byEmail = await db.appUser.findUnique({
    where: { email: account.email },
    select: { id: true },
  });

  if (byName === null && byEmail === null) {
    try {
      return { outcome: "created", userId: await createDemoAccount(db, account, password) };
    } catch (error) {
      if (mayRetry && isUniqueViolation(error)) return seedAccount(db, account, password, false);
      throw error;
    }
  }
  if (byName === null || byEmail === null || byName.id !== byEmail.id)
    return { outcome: "skipped" };
  return { outcome: await refreshDemoPassword(db, byName, password), userId: byName.id };
}

/**
 * Gives a demo user the adult `profile` row sign-up would have written (NUT-19 T5). `ON CONFLICT DO
 * NOTHING` (`skipDuplicates`): a profile that already exists is never overwritten, and a second run
 * writes nothing. Accounts made before the `profile` table existed get their row on the next seed.
 */
async function ensureDemoProfile(db: PrismaClient, userId: string): Promise<void> {
  await db.profile.createMany({
    data: [{ userId, dateOfBirth: new Date(`${DEMO_DATE_OF_BIRTH}T00:00:00.000Z`) }],
    skipDuplicates: true,
  });
}

/** Seeds both demo accounts, one line of output per outcome that needs attention. Idempotent. */
export async function seedDemoAccounts(db: PrismaClient, password: string): Promise<void> {
  const counts: Record<Outcome, number> = { created: 0, updated: 0, unchanged: 0, skipped: 0 };
  for (const account of DEMO_ACCOUNTS) {
    const { outcome, userId } = await seedAccount(db, account, password);
    counts[outcome] += 1;
    if (userId !== undefined) await ensureDemoProfile(db, userId);
    if (outcome === "skipped") {
      console.log("demo account skipped: name or email already in use");
    }
  }
  console.log(
    `Seed: demo accounts created ${String(counts.created)}, password updated ` +
      `${String(counts.updated)}, unchanged ${String(counts.unchanged)}.`,
  );
}
