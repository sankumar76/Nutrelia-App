import "server-only";
import { REQUEST_ID_HEADER } from "@/lib/request-id";
import { logError } from "./log-event";
import { OPS_EVENTS } from "./ops-events";
import { runWithRequestId } from "./request-context";

/** The request headers as `onRequestError` receives them. */
type RequestHeaders = Readonly<Record<string, string | string[] | undefined>>;

/**
 * One line for a failed request: the fixed event name and the request ID that `src/proxy.ts` put on
 * the forwarded request (NFR-13). The error, its message, the path and every other header stay out
 * (NFR-04). A missing or malformed ID gives a line without one.
 */
export function logRequestError(headers: RequestHeaders): void {
  const requestId = headers[REQUEST_ID_HEADER];
  runWithRequestId(typeof requestId === "string" ? requestId : undefined, () => {
    logError(OPS_EVENTS.REQUEST_FAILED);
  });
}
