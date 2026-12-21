import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { runWithRequestId } from "@/server/log/request-context";
import type { EmailMessage } from "./email-sender";
import { createResendAdapter, type ResendClient } from "./resend-adapter";

const SENTINEL_KEY = "FAKE_KEY_SENTINEL_a4f8";
const message: EmailMessage = {
  to: "sentinel.addr@example.test",
  subject: "SENTINEL_SUBJECT_91c2",
  text: "SENTINEL_BODY_5d7e https://example.test/verify?token=SENTINEL_TOKEN_0b13",
};
const FROM = "Nutrelia <noreply@example.test>";

type SendArgs = Parameters<ResendClient["emails"]["send"]>[0];
type SendOptions = Parameters<ResendClient["emails"]["send"]>[1];

/** Stub of the SDK: records the payloads and options and answers with whatever the case needs. */
function stubClient(
  answer: () => Promise<unknown>,
): ResendClient & { readonly calls: SendArgs[]; readonly options: SendOptions[] } {
  const calls: SendArgs[] = [];
  const options: SendOptions[] = [];
  return {
    calls,
    options,
    emails: {
      send: (payload, requestOptions) => {
        calls.push(payload);
        options.push(requestOptions);
        return answer();
      },
    },
  };
}

const sent = { data: { id: "stub-id-1" }, error: null, headers: null };

function apiError(
  statusCode: number | null,
  headers: Record<string, string> | null = null,
  name = statusCode === 429 ? "rate_limit_exceeded" : "application_error",
) {
  return {
    data: null,
    error: {
      name,
      statusCode,
      message: `raw provider text about ${message.to} ${message.subject} ${SENTINEL_KEY}`,
    },
    headers,
  };
}

let consoleError: MockInstance<typeof console.error>;
beforeEach(() => {
  consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.doUnmock("resend");
});

function sender(client: ResendClient) {
  return createResendAdapter({ apiKey: SENTINEL_KEY, from: FROM, client });
}

function loggedText(): string {
  return JSON.stringify(consoleError.mock.calls);
}

describe("Resend adapter (AC-2)", () => {
  it("AC-2 calls the SDK once with exactly from, to, subject and text and answers ok", async () => {
    const client = stubClient(() => Promise.resolve(sent));
    await expect(sender(client).send(message)).resolves.toEqual({ ok: true, data: null });
    expect(client.calls).toEqual([
      { from: FROM, to: message.to, subject: message.subject, text: message.text },
    ]);
    expect(JSON.stringify(client.calls)).not.toContain(SENTINEL_KEY);
  });

  it("AC-2 sends `from` verbatim, also as a bare address", async () => {
    const client = stubClient(() => Promise.resolve(sent));
    await createResendAdapter({ apiKey: "k", from: "noreply@example.test", client }).send(message);
    expect(client.calls[0]?.from).toBe("noreply@example.test");
  });

  it("AC-2 constructs the SDK with the key once, on first send, and not at creation", async () => {
    const constructed: string[] = [];
    const sdkSend = vi.fn(() => Promise.resolve(sent));
    vi.resetModules();
    vi.doMock("resend", () => ({
      Resend: class {
        readonly emails = { send: sdkSend };
        constructor(key: string) {
          constructed.push(key);
        }
      },
    }));
    const { createResendAdapter: create } = await import("./resend-adapter");
    const adapter = create({ apiKey: SENTINEL_KEY, from: FROM });
    expect(constructed).toEqual([]);
    await adapter.send(message);
    await adapter.send(message);
    expect(constructed).toEqual([SENTINEL_KEY]);
    expect(sdkSend).toHaveBeenCalledTimes(2);
  });
});

describe("Resend adapter failures (AC-6)", () => {
  it.each([401, 403, 422, 500, 502, 503])(
    "AC-6 maps a provider error with status %i to INTERNAL, never ok",
    async (status) => {
      const result = await sender(stubClient(() => Promise.resolve(apiError(status)))).send(
        message,
      );
      expect(result).toMatchObject({ ok: false, error: { code: "INTERNAL" } });
    },
  );

  it("AC-6 maps a locally generated error (status null) to INTERNAL", async () => {
    const result = await sender(stubClient(() => Promise.resolve(apiError(null)))).send(message);
    expect(result).toMatchObject({ ok: false, error: { code: "INTERNAL" } });
  });

  it("AC-6 maps 429 to RATE_LIMITED with the provider's retry-after", async () => {
    const answer = apiError(429, { "retry-after": "17" });
    const result = await sender(stubClient(() => Promise.resolve(answer))).send(message);
    expect(result).toMatchObject({ ok: false, error: { code: "RATE_LIMITED", retryAfter: 17 } });
  });

  it.each([undefined, "", "abc", "0", "-5", "1.5"])(
    "AC-6 falls back to 60 seconds for retry-after %j",
    async (header) => {
      const headers = header === undefined ? null : { "retry-after": header };
      const result = await sender(stubClient(() => Promise.resolve(apiError(429, headers)))).send(
        message,
      );
      expect(result).toMatchObject({ ok: false, error: { code: "RATE_LIMITED", retryAfter: 60 } });
    },
  );

  // QLT-04: a retry-after above the cap is capped, not replaced by the default.
  it.each([
    ["3600", 3_600],
    ["3601", 3_600],
    ["999999", 3_600],
    ["1", 1],
  ])("AC-6 passes retry-after %s on as %i seconds", async (header, expected) => {
    const answer = apiError(429, { "retry-after": header });
    const result = await sender(stubClient(() => Promise.resolve(answer))).send(message);
    expect(result).toMatchObject({
      ok: false,
      error: { code: "RATE_LIMITED", retryAfter: expected },
    });
  });

  // QLT-04: the SDK hands back the API body, which may carry the error name but no status.
  it.each(["rate_limit_exceeded", "daily_quota_exceeded", "monthly_quota_exceeded"])(
    "AC-6 maps the provider error %s to RATE_LIMITED even without a status",
    async (name) => {
      const answer = {
        data: null,
        error: { name, message: "m" },
        headers: { "retry-after": "90" },
      };
      const result = await sender(stubClient(() => Promise.resolve(answer))).send(message);
      expect(result).toMatchObject({ ok: false, error: { code: "RATE_LIMITED", retryAfter: 90 } });
    },
  );

  it("AC-6 maps 429 with an unknown error name to RATE_LIMITED", async () => {
    const answer = apiError(429, null, "something_new");
    const result = await sender(stubClient(() => Promise.resolve(answer))).send(message);
    expect(result).toMatchObject({ ok: false, error: { code: "RATE_LIMITED", retryAfter: 60 } });
  });

  it.each([
    ["a validation error", apiError(422, null, "validation_error")],
    ["a status that is not a number", { data: null, error: { name: "x", statusCode: "429" } }],
    ["an error name that is not a string", { data: null, error: { name: 429, statusCode: null } }],
  ])("AC-6 does not treat %s as a rate limit", async (_label, answer) => {
    const result = await sender(stubClient(() => Promise.resolve(answer))).send(message);
    expect(result).toMatchObject({ ok: false, error: { code: "INTERNAL" } });
  });

  it.each([
    ["rejects with an Error", () => Promise.reject(new Error(`ECONNRESET ${message.to}`))],
    // Providers and HTTP libraries do reject with non-Error values; the adapter must cope.
    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
    ["rejects with a string", () => Promise.reject(`boom ${message.to}`)],
    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
    ["rejects with undefined", () => Promise.reject(undefined)],
    [
      "throws synchronously",
      () => {
        throw new TypeError(`fetch failed ${message.subject}`);
      },
    ],
  ])("AC-6 returns an error Result when the SDK %s", async (_name, answer) => {
    const result = await sender(stubClient(answer)).send(message);
    expect(result).toMatchObject({ ok: false, error: { code: "INTERNAL" } });
  });

  it.each([
    ["no data and no error", { data: null, error: null }],
    ["undefined", undefined],
    ["an empty object", {}],
    ["a string", "ok"],
    ["a non-object error", { data: null, error: "boom" }],
  ])("AC-6 treats a malformed answer (%s) as a failure", async (_name, answer) => {
    const result = await sender(stubClient(() => Promise.resolve(answer))).send(message);
    expect(result).toMatchObject({ ok: false, error: { code: "INTERNAL" } });
  });

  it("AC-6 gives up after 10 seconds, leaves no timer and ignores a late answer", async () => {
    vi.useFakeTimers();
    let settle: (value: unknown) => void = () => undefined;
    const client = stubClient(() => new Promise((resolve) => (settle = resolve)));
    const pending = sender(client).send(message);
    await vi.advanceTimersByTimeAsync(9_999);
    let early = false;
    void pending.then(() => (early = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(early).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toMatchObject({ ok: false, error: { code: "INTERNAL" } });
    expect(vi.getTimerCount()).toBe(0);
    settle(sent);
    await vi.advanceTimersByTimeAsync(0);
    expect(consoleError).toHaveBeenCalledOnce();
  });

  // QLT-03: the deadline cancels the provider call, so a message reported as failed is not sent later.
  it("AC-6 passes an abort signal to the provider and aborts it at the 10 second deadline", async () => {
    vi.useFakeTimers();
    const client = stubClient(() => new Promise(() => undefined));
    const pending = sender(client).send(message);
    await vi.advanceTimersByTimeAsync(9_999);
    const signal = client.options[0]?.signal;
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(signal?.aborted).toBe(true);
    await expect(pending).resolves.toMatchObject({ ok: false, error: { code: "INTERNAL" } });
  });

  it("AC-6 does not abort the provider call after a normal answer", async () => {
    const client = stubClient(() => Promise.resolve(sent));
    await sender(client).send(message);
    expect(client.options[0]?.signal?.aborted).toBe(false);
  });

  // PRF-03: with a key the provider delivers a message once even if the caller sends it again.
  it("AC-6 sends the caller's idempotency key to the provider", async () => {
    const client = stubClient(() => Promise.resolve(sent));
    await sender(client).send({ ...message, idempotencyKey: "verify-7f3a" });
    expect(client.options[0]?.idempotencyKey).toBe("verify-7f3a");
    expect(client.calls[0]).not.toHaveProperty("idempotencyKey");
  });

  it("AC-6 sends no idempotency key when the caller gives none", async () => {
    const client = stubClient(() => Promise.resolve(sent));
    await sender(client).send(message);
    expect(client.options[0]).not.toHaveProperty("idempotencyKey");
  });

  it("AC-6 clears its timer after a normal answer", async () => {
    vi.useFakeTimers();
    await sender(stubClient(() => Promise.resolve(sent))).send(message);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("AC-6 logs a fixed line and never the address, subject, body, key or provider text", async () => {
    const answers = [apiError(429, { "retry-after": "5" }), apiError(500)];
    for (const answer of answers) {
      await sender(stubClient(() => Promise.resolve(answer))).send(message);
    }
    await sender(stubClient(() => Promise.reject(new Error(`${message.to} ${SENTINEL_KEY}`)))).send(
      message,
    );
    expect(consoleError).toHaveBeenCalledTimes(3);
    expect(loggedText()).toContain("429");
    expect(loggedText()).not.toMatch(/SENTINEL|example\.test|raw provider/);
  });

  it("AC-6 keeps the Result free of the address, subject, body and key", async () => {
    const results = await Promise.all([
      sender(stubClient(() => Promise.resolve(apiError(429)))).send(message),
      sender(stubClient(() => Promise.resolve(apiError(500)))).send(message),
      sender(stubClient(() => Promise.reject(new Error(SENTINEL_KEY)))).send(message),
    ]);
    expect(JSON.stringify(results)).not.toMatch(/SENTINEL|example\.test|raw provider/);
  });

  it("AC-6 lets the caller retry: fail, fail, success gives false, false, true", async () => {
    const answers = [apiError(500), Promise.reject(new Error("x")), sent];
    let call = 0;
    const adapter = sender(
      stubClient(() => {
        const answer = answers[call++];
        return answer instanceof Promise ? answer : Promise.resolve(answer);
      }),
    );
    const outcomes = [];
    for (let attempt = 0; attempt < 3; attempt++) outcomes.push((await adapter.send(message)).ok);
    expect(outcomes).toEqual([false, false, true]);
  });

  it("AC-6 does not retry inside one send", async () => {
    const client = stubClient(() => Promise.resolve(apiError(500)));
    await sender(client).send(message);
    expect(client.calls).toHaveLength(1);
  });

  it("AC-6 returns an error Result when the SDK cannot be loaded, and loads again next time", async () => {
    vi.resetModules();
    let attempts = 0;
    vi.doMock("resend", () => {
      if (++attempts === 1) throw new Error("module missing");
      return {
        Resend: class {
          readonly emails = { send: () => Promise.resolve(sent) };
        },
      };
    });
    const { createResendAdapter: create } = await import("./resend-adapter");
    const adapter = create({ apiKey: "k", from: FROM });
    expect((await adapter.send(message)).ok).toBe(false);
    expect((await adapter.send(message)).ok).toBe(true);
  });
});

// NUT-116 AC-1 (b): the adapter logs through the structured logger, so each line is one JSON object
// with a fixed event name, the provider's HTTP status only, and inside a request the request ID.
describe("Resend adapter log lines (AC-1 (b))", () => {
  const REQUEST_ID = "forwarded-request-0001";
  const lineFor = (fields: Record<string, unknown>) =>
    JSON.stringify({ level: "error", ...fields, requestId: REQUEST_ID });

  it("a provider rejection is one JSON line with the event, the status and the request ID", async () => {
    await runWithRequestId(REQUEST_ID, () =>
      sender(stubClient(() => Promise.resolve(apiError(500)))).send(message),
    );
    expect(consoleError.mock.calls).toEqual([
      [lineFor({ event: "email.provider.rejected", status: 500 })],
    ]);
  });

  it("a 429 keeps its status in the line", async () => {
    await runWithRequestId(REQUEST_ID, () =>
      sender(stubClient(() => Promise.resolve(apiError(429, { "retry-after": "5" })))).send(
        message,
      ),
    );
    expect(consoleError.mock.calls).toEqual([
      [lineFor({ event: "email.provider.rejected", status: 429 })],
    ]);
  });

  it("a rejection with no HTTP status writes no status field", async () => {
    await runWithRequestId(REQUEST_ID, () =>
      sender(stubClient(() => Promise.resolve(apiError(null)))).send(message),
    );
    expect(consoleError.mock.calls).toEqual([[lineFor({ event: "email.provider.rejected" })]]);
  });

  it("a thrown error is one JSON line with the fixed event and none of the cause", async () => {
    const cause = new Error(`${message.to} ${SENTINEL_KEY}`);
    await runWithRequestId(REQUEST_ID, () =>
      sender(stubClient(() => Promise.reject(cause))).send(message),
    );
    expect(consoleError.mock.calls).toEqual([[lineFor({ event: "email.provider.failed" })]]);
    expect(loggedText()).not.toMatch(/SENTINEL|example\.test/);
  });
});
