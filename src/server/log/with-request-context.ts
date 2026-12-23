import "server-only";
import { headers } from "next/headers";
import { REQUEST_ID_HEADER } from "@/lib/request-id";
import { runWithRequestId } from "./request-context";

/**
 * The request boundary for Server Actions and route handlers: reads the ID that `src/proxy.ts` set
 * on the forwarded request and runs `callback` so that every log line it writes carries it (AC-1).
 * The header is the proxy's own (a client-sent value is overwritten there), and a malformed one is
 * ignored by `runWithRequestId`. Call it only while serving a request: `headers()` throws elsewhere.
 */
export async function withRequestContext<T>(callback: () => Promise<T>): Promise<T> {
  const requestId = (await headers()).get(REQUEST_ID_HEADER);
  return runWithRequestId(requestId, callback);
}
