import { randomInt } from "node:crypto";
import { expect, type BrowserContext } from "@playwright/test";
import { withOutboxDb } from "./outbox-db";

// Reading a mailed verification link from the test mailbox table (NUT-117). The link's origin is the
// deployment's base URL, which is not the e2e server's port, so only its path and fragment are used.

const LINK = /\/verify-email#token=[\w.-]+/;

/**
 * Gives this context its own client address (the ci server trusts `x-forwarded-for`), so the resend
 * limit per address cannot be used up by another test that runs at the same moment. 198.18.0.0/15 is
 * reserved for tests (RFC 2544).
 */
export async function useOwnClientIp(context: BrowserContext): Promise<void> {
  const address = `198.18.${String(randomInt(256))}.${String(randomInt(1, 255))}`;
  await context.setExtraHTTPHeaders({ "x-forwarded-for": address });
}

async function latestBody(email: string): Promise<string> {
  return withOutboxDb(async (db) => {
    const row = await db.emailOutbox.findFirst({
      where: { toAddress: email.toLowerCase() },
      orderBy: { createdAt: "desc" },
    });
    return row?.bodyText ?? "";
  });
}

/** `/verify-email#token=...` of the newest mail to `email`; the send happens after the response. */
export async function verificationPath(email: string): Promise<string> {
  await expect.poll(() => latestBody(email), { timeout: 15_000 }).toMatch(LINK);
  const path = LINK.exec(await latestBody(email))?.[0];
  if (path === undefined) throw new Error("no verification link was mailed");
  return path;
}

export async function mailCount(email: string): Promise<number> {
  return withOutboxDb((db) => db.emailOutbox.count({ where: { toAddress: email.toLowerCase() } }));
}

/** Moves every mail to `email` back in time, to test the mailbox's 7-day listing (P-13). */
export async function ageMail(email: string, days: number): Promise<void> {
  const createdAt = new Date(Date.now() - days * 86_400_000);
  await withOutboxDb((db) =>
    db.emailOutbox.updateMany({ where: { toAddress: email.toLowerCase() }, data: { createdAt } }),
  );
}

export async function isVerified(email: string): Promise<boolean> {
  return withOutboxDb(async (db) => {
    const user = await db.appUser.findUniqueOrThrow({ where: { email: email.toLowerCase() } });
    return user.emailVerified;
  });
}
