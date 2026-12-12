import "server-only";
import { z } from "zod";
import { ok } from "@/lib/result";
import messages from "@/messages/en.json";
import { sendFailed, type EmailSender, type SendResult } from "./email-sender";

/** The part of the Resend SDK this adapter uses; a test passes a stub instead of the SDK. */
export interface ResendClient {
  readonly emails: {
    send(payload: { from: string; to: string; subject: string; text: string }): Promise<unknown>;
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
const MAX_RETRY_AFTER_SECONDS = 3_600;
const HTTP_TOO_MANY_REQUESTS = 429;

// The SDK returns API errors as `{ data: null, error, headers }` and does not throw for them.
// Success needs `error` empty and a `data` object; anything else, including a malformed answer,
// is a failure.
const sdkResponse = z.looseObject({
  data: z.looseObject({}).nullish(),
  error: z.looseObject({ statusCode: z.number().nullish() }).nullish(),
  headers: z.record(z.string(), z.unknown()).nullish(),
});

type Outcome =
  | { readonly kind: "sent" }
  | { readonly kind: "failed"; readonly status: number | null; readonly retryAfter: number };

function retryAfterSeconds(headers: Readonly<Record<string, unknown>> | null | undefined): number {
  const raw = headers?.["retry-after"];
  // Whole seconds only; an HTTP date or a fraction falls back to the default.
  const seconds =
    typeof raw === "string" && /^\d+$/.test(raw) ? Number.parseInt(raw, 10) : Number.NaN;
  return Number.isSafeInteger(seconds) && seconds >= 1 && seconds <= MAX_RETRY_AFTER_SECONDS
    ? seconds
    : DEFAULT_RETRY_AFTER_SECONDS;
}

function readOutcome(response: unknown): Outcome {
  const parsed = sdkResponse.safeParse(response);
  if (!parsed.success)
    return { kind: "failed", status: null, retryAfter: DEFAULT_RETRY_AFTER_SECONDS };
  const { data, error, headers } = parsed.data;
  if (error == null && data != null) return { kind: "sent" };
  return {
    kind: "failed",
    status: error?.statusCode ?? null,
    retryAfter: retryAfterSeconds(headers),
  };
}

/** Rejects after `ms`; `clear` stops the timer once the race is decided. */
function deadline(ms: number): { readonly promise: Promise<never>; readonly clear: () => void } {
  let timer: NodeJS.Timeout | undefined;
  const promise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error("provider timeout"));
    }, ms);
  });
  return {
    promise,
    clear: () => {
      clearTimeout(timer);
    },
  };
}

/**
 * Production transport (AC-2, AC-6). Never throws: an API error, a thrown error, a malformed
 * answer and a timeout all become an error Result. Logs a fixed line with the HTTP status only,
 * because provider messages and thrown errors can contain the address, the subject or the key.
 */
export function createResendAdapter(options: ResendAdapterOptions): EmailSender {
  // Loaded on the first send so the outbox transport never pulls the SDK in. A failed load is
  // not remembered, so the next send tries again.
  let loading: Promise<ResendClient> | undefined;
  function client(): Promise<ResendClient> {
    if (options.client !== undefined) return Promise.resolve(options.client);
    loading ??= import("resend").then(
      ({ Resend }) => new Resend(options.apiKey),
      (error: unknown) => {
        loading = undefined;
        throw error;
      },
    );
    return loading;
  }

  return {
    async send(message): Promise<SendResult> {
      const limit = deadline(SEND_TIMEOUT_MS);
      try {
        const response = await Promise.race([
          client().then((sdk) =>
            sdk.emails.send({
              from: options.from,
              to: message.to,
              subject: message.subject,
              text: message.text,
            }),
          ),
          limit.promise,
        ]);
        const outcome = readOutcome(response);
        if (outcome.kind === "sent") return ok(null);
        console.error(`email: provider rejected the message (status ${String(outcome.status)})`);
        if (outcome.status === HTTP_TOO_MANY_REQUESTS) {
          return {
            ok: false,
            error: {
              code: "RATE_LIMITED",
              message: messages.Email.rateLimited,
              retryAfter: outcome.retryAfter,
            },
          };
        }
        return sendFailed();
      } catch {
        console.error("email: provider call failed or timed out");
        return sendFailed();
      } finally {
        limit.clear();
      }
    },
  };
}
