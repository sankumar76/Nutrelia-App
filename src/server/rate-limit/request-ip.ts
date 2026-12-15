import "server-only";
import { headers } from "next/headers";
import { parseClientIp } from "./client-ip";

/**
 * The client address of the current request, for the throttle (AC-13): the first
 * `x-forwarded-for` value, parsed and reduced by `parseClientIp`. Only call it inside a Server
 * Action or a route handler. On Vercel the platform sets this header and drops client-supplied
 * values; on `local` and `ci` it is trusted as sent (architecture section 8, "Client IP").
 */
export async function readClientIp(): Promise<string | undefined> {
  return parseClientIp((await headers()).get("x-forwarded-for"));
}
