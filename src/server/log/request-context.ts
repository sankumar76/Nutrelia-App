import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { isValidRequestId } from "@/lib/request-id";
import type { Result } from "@/lib/result";

// The request-scoped carrier of the request ID (NFR-13, architecture section 9.3). The logger is
// synchronous and called deep inside services, so it cannot await `headers()`; the boundary
// (`withRequestContext`) reads the ID once and every log line written while the callback runs, in
// any async continuation of it, finds it here. The module reads nothing from a request itself.

interface RequestContext {
  readonly requestId: string;
}

const storage = new AsyncLocalStorage<RequestContext>();

/**
 * Runs `callback` with `requestId` as the ID of every log line it writes. An ID that does not match
 * the accepted format is not stored (it could forge a log line), so the callback runs without one.
 */
export function runWithRequestId<T>(requestId: string | null | undefined, callback: () => T): T {
  return isValidRequestId(requestId) ? storage.run({ requestId }, callback) : callback();
}

/** The ID of the request being served, or `undefined` outside a request (boot, seed, tests). */
export function currentRequestId(): string | undefined {
  return storage.getStore()?.requestId;
}

/**
 * Sets `requestId` on a failed `Result` with code `INTERNAL` (architecture section 6: "generic
 * message + request ID"). Called at the action boundary, never by a service. Every other result,
 * and any result outside a request, is returned unchanged.
 */
export function attachRequestId<T>(result: Result<T>): Result<T> {
  const requestId = currentRequestId();
  if (result.ok || result.error.code !== "INTERNAL" || requestId === undefined) return result;
  return { ok: false, error: { ...result.error, requestId } };
}
