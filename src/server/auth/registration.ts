import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { isAdult } from "@/lib/age";

// The two server-only guarantees behind the 18+ gate (architecture section 5.1 rule 1 and section 8,
// "Sign-up and sign-in surface" rule 2). Both are plain `AsyncLocalStorage` values, so nothing in
// them can be reached from a request body:
//
// 1. The registration context. It exists only inside `runAsAdultRegistration`, which refuses a
//    date of birth that is not an adult one. `databaseHooks.user.create.before` refuses every user
//    insert made outside it, so a direct `auth.api.signUpEmail` call writes 0 rows.
// 2. The transaction scope. Better Auth runs a sign-up inside `prisma.$transaction` (adapter option
//    `transaction: true`). `withTransactionScope` hands Better Auth a client whose `$transaction`
//    also exposes the transaction client to our hook, which writes the `profile` row in the same
//    transaction, before commit. `databaseHooks.user.create.after` cannot do this: Better Auth
//    queues `after` hooks until the transaction has committed.

/** What the person agreed to at sign-up, stored on their `app_user` row (NUT-119 AC-5). */
export interface ConsentRecord {
  /** The version of the privacy text that was agreed to (`src/config/consent.ts`). */
  readonly consentVersion: string;
  /** The instant of the agreement. */
  readonly consentAt: Date;
}

interface Registration {
  readonly dateOfBirth: string;
  readonly consent: ConsentRecord;
  /** Told that the profile row of a NEW account was written (never for an existing email). */
  readonly onProfileWritten: (() => void) | undefined;
}

const registrations = new AsyncLocalStorage<Registration>();
const transactions = new AsyncLocalStorage<Prisma.TransactionClient>();

/**
 * Runs `work` with a registration context. The date of birth must already have passed the server's
 * age check; it is checked again here, so a caller bug cannot open the door to a minor. The consent
 * must come from a parsed sign-up input, where only a ticked box passes (NUT-119 AC-4).
 *
 * `onProfileWritten` tells the caller that this sign-up wrote a new account: the library answers an
 * existing email with a synthetic success, so its return value cannot say so (NUT-117).
 */
export function runAsAdultRegistration<T>(
  dateOfBirth: string,
  today: string,
  consent: ConsentRecord,
  work: () => Promise<T>,
  onProfileWritten?: () => void,
): Promise<T> {
  if (!isAdult(dateOfBirth, today)) {
    return Promise.reject(new Error("registration context refused: not an adult date of birth"));
  }
  return registrations.run({ dateOfBirth, consent, onProfileWritten }, work);
}

/**
 * `databaseHooks.user.create.before`: `false` aborts the insert. A user can only be created inside
 * a registration context (architecture section 8, rule 2).
 */
export function isUserCreateAllowed(): boolean {
  return registrations.getStore() !== undefined;
}

/** The only `providerId` a sign-up creates. */
const CREDENTIAL_PROVIDER = "credential";

/**
 * `databaseHooks.account.create.before`: the credential account is the second write of a sign-up,
 * still inside the transaction and before commit. The `profile` row goes in here, and the consent
 * onto the user's row, in that same transaction, so a failure rolls the user, the account, the
 * profile and the consent back together: no account exists without its recorded consent.
 *
 * The error it throws carries no cause and no message from the database: a Prisma error can quote
 * the query arguments, and the date of birth must never reach a log or a response (NFR-04).
 */
export async function writeProfileInTransaction(account: {
  readonly userId: string;
  readonly providerId: string;
}): Promise<void> {
  if (account.providerId !== CREDENTIAL_PROVIDER) return;
  const registration = registrations.getStore();
  const transaction = transactions.getStore();
  if (registration === undefined || transaction === undefined) {
    throw new Error("profile write refused: no registration context or no transaction");
  }
  try {
    await transaction.profile.create({
      data: {
        userId: account.userId,
        // `Date.UTC` midnight of the typed day: a `date` column keeps the day and no zone.
        dateOfBirth: new Date(`${registration.dateOfBirth}T00:00:00.000Z`),
      },
    });
    await transaction.appUser.update({
      where: { id: account.userId },
      data: registration.consent,
    });
  } catch {
    throw new Error("profile write failed");
  }
  registration.onProfileWritten?.();
}

type TransactionRunner = (...args: readonly unknown[]) => unknown;

/**
 * The same client, except that `$transaction(callback)` runs the callback with the transaction
 * client stored in the transaction scope. Everything else is forwarded untouched.
 */
export function withTransactionScope(db: PrismaClient): PrismaClient {
  return new Proxy(db, {
    get(target, property) {
      const value: unknown = Reflect.get(target, property, target);
      if (property !== "$transaction" || typeof value !== "function") return value;
      const open: TransactionRunner = (callback, ...rest) => {
        const args: unknown[] =
          typeof callback === "function"
            ? [
                (client: Prisma.TransactionClient): unknown =>
                  transactions.run(client, (): unknown =>
                    Reflect.apply(callback, undefined, [client]),
                  ),
                ...rest,
              ]
            : [callback, ...rest];
        const result: unknown = Reflect.apply(value, target, args);
        return result;
      };
      return open;
    },
  });
}

/**
 * The two database hooks, ready for `betterAuth({ databaseHooks })`. `user.create.before` refuses
 * a user outside a registration context; `account.create.before` writes the profile in the same
 * transaction. Returning `false` from a hook aborts the insert (Better Auth contract).
 */
export const registrationDatabaseHooks = {
  user: {
    create: {
      before: (): Promise<false | undefined> =>
        Promise.resolve(isUserCreateAllowed() ? undefined : false),
    },
  },
  account: {
    create: {
      before: async (account: {
        readonly userId: string;
        readonly providerId: string;
      }): Promise<undefined> => {
        await writeProfileInTransaction(account);
        return undefined;
      },
    },
  },
} as const;
