import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/server/db";

/** Budget for the whole probe. The connect timeout in db.ts is longer; this one answers a monitor. */
const PROBE_TIMEOUT_MS = 3_000;

/**
 * True when the database answers a constant query in time. Any failure (unreachable, wrong
 * credentials, timeout) is reported as `false` and the cause is dropped on purpose: connection
 * errors can carry host names and must never reach a response or a log (AC-6).
 */
export async function isDatabaseUp(timeoutMs: number = PROBE_TIMEOUT_MS): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error("probe timeout"));
    }, timeoutMs);
  });
  try {
    await Promise.race([getDb().$queryRaw(Prisma.sql`SELECT 1`), deadline]);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
