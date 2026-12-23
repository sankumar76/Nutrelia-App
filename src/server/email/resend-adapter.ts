import "server-only";
import { z } from "@/lib/zod-config";
import { ok } from "@/lib/result";
import { logError } from "@/server/log/log-event";
import { OPS_EVENTS } from "@/server/log/ops-events";
import {
  rateLimited,
  sendFailed,
  type EmailMessage,
  type EmailSender,
  type SendResult,
} from "./email-sender";

/** The part of the Resend SDK this adapter uses; a test passes a stub instead of the SDK. */
export interface ResendClient {
  readonly emails: {
    send(
      payload: { from: string; to: string; subject: string; text: string },
      options?: { signal?: AbortSignal; idempotencyKey?: string },
    ): Promise<unknown>;
  };
}

export interface ResendAdapterOptions {
  readonly apiKey: string;
  /** `Name <address>` or a bare address; goes to the provider as `from`. */
  readonly from: string;
  /** Test seam. Defaults to the real SDK, loaded on the first send. */
  readonly client?: ResendClient;
}

/** The provider call takes about 0.3 s (NFR-16); anything past this is treated as failed. */
const SEND_TIMEOUT_MS = 10_000;
/** Wait advised to a caller when the provider rate-limits and does not say how long. */
const DEFAULT_RETRY_AFTER_SECONDS = 60;
/** Longest wait passed on to a caller; a quota that resets later is still shown as one hour. */
const MAX_RETRY_AFTER_SECONDS = 3_600;
const HTTP_TOO_MANY_REQUESTS = 429;
// Error names the provider documents for its rate and quota limits. The SDK returns the API body
// as `error` and does not add the HTTP status to it, so the name is the second signal.
const RATE_LIMIT_ERROR_NAMES: ReadonlySet<string> = new Set([
  "rate_limit_exceeded",
  "daily_quota_exceeded",
  "monthly_quota_exceeded",
]);

// The SDK returns API errors as `{ data: null, error, headers }` and does not throw for them.
// Success needs `error` empty and a `data` object; anything else, including a malformed answer,
// is a failure.
const sdkResponse = z.looseObject({
  data: z.looseObject({}).nullish(),
  // `statusCode` and `name` are read defensively below: a wrong type must not hide the failure.
  error: z
    .looseObject({ statusCode: z.unknown().optional(), name: z.unknown().optional() })
    .nullish(),
  headers: z.record(z.string(), z.unknown()).nullish(),
});

type Outcome =
  | { readonly kind: "sent" }
  | {
      readonly kind: "failed";
      readonly status: number | null;
      readonly limited: boolean;
      readonly retryAfter: number;
    };

function retryAfterSeconds(headers: Readonly<Record<string, unknown>> | null | undefined): number {
  const raw = headers?.["retry-after"];
  // Whole seconds only; an HTTP date or a fraction falls back to the default.
  const seconds =
    typeof raw === "string" && /^\d+$/.test(raw) ? Number.parseInt(raw, 10) : Number.NaN;
  return Number.isSafeInteger(seconds) && seconds >= 1
    ? Math.min(seconds, MAX_RETRY_AFTER_SECONDS)
    : DEFAULT_RETRY_AFTER_SECONDS;
}

function readOutcome(response: unknown): Outcome {
  const parsed = sdkResponse.safeParse(response);
  if (!parsed.success) {
    return {
      kind: "failed",
      status: null,
      limited: false,
      retryAfter: DEFAULT_RETRY_AFTER_SECONDS,
    };
  }
  const { data, error, headers } = parsed.data;
  if (error == null && data != null) return { kind: "sent" };
  const status = typeof error?.statusCode === "number" ? error.statusCode : null;
  const name = typeof error?.name === "string" ? error.name : "";
  return {
    kind: "failed",
    status,
    limited: status === HTTP_TOO_MANY_REQUESTS || RATE_LIMIT_ERROR_NAMES.has(name),
    retryAfter: retryAfterSeconds(headers),
  };
}

/** Loads the SDK on the first send so the outbox transport never pulls it in. */
function createClientLoader(options: ResendAdapterOptions): () => Promise<ResendClient> {
  // A failed load is not remembered, so the next send tries again.
  let loading: Promise<ResendClient> | undefined;
  return () => {
    if (options.client !== undefined) return Promise.resolve(options.client);
    loading ??= import("resend").then(
      ({ Resend }) => new Resend(options.apiKey),
      (error: unknown) => {
        loading = undefined;
        throw error;
      },
    );
    return loading;
  };
}

/**
 * One provider call with a deadline. At the deadline the request is aborted, which frees the
 * connection and stops a request that has not left yet. It cannot recall one the provider has
 * already received, so a retry may still send twice unless the caller gave an `idempotencyKey`.
 * The timer is always cleared.
 */
async function callProvider(
  load: () => Promise<ResendClient>,
  options: ResendAdapterOptions,
  message: EmailMessage,
): Promise<unknown> {
  const controller = new AbortController();
  let timer: NodeJS.Timeout | undefined;
  const expired = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error("provider timeout"));
    }, SEND_TIMEOUT_MS);
  });
  const requestOptions = {
    signal: controller.signal,
    ...(message.idempotencyKey === undefined ? {} : { idempotencyKey: message.idempotencyKey }),
  };
  const payload = {
    from: options.from,
    to: message.to,
    subject: message.subject,
    text: message.text,
  };
  try {
    return await Promise.race([
      load().then((sdk) => sdk.emails.send(payload, requestOptions)),
      expired,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Production transport (AC-2, AC-6). Never throws: an API error, a thrown error, a malformed
 * answer and a timeout all become an error Result. Logs a fixed event with the HTTP status only,
 * because provider messages and thrown errors can contain the address, the subject or the key.
 */
export function createResendAdapter(options: ResendAdapterOptions): EmailSender {
  const load = createClientLoader(options);
  return {
    async send(message): Promise<SendResult> {
      try {
        const outcome = readOutcome(await callProvider(load, options, message));
        if (outcome.kind === "sent") return ok(null);
        logError(
          OPS_EVENTS.EMAIL_PROVIDER_REJECTED,
          outcome.status === null ? {} : { status: outcome.status },
        );
        return outcome.limited ? rateLimited(outcome.retryAfter) : sendFailed();
      } catch {
        logError(OPS_EVENTS.EMAIL_PROVIDER_FAILED);
        return sendFailed();
      }
    },
  };
}
