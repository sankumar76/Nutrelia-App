import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { createEmailSender, type EmailSenderEnv } from "./create-email-sender";
import type { EmailMessage, OutboxStore } from "./email-sender";

// The Resend adapter is replaced so the decision table can count provider calls without a client.
const { providerSend } = vi.hoisted(() => ({ providerSend: vi.fn() }));
vi.mock("./resend-adapter", () => ({
  createResendAdapter: () => ({ send: providerSend }),
}));

const message: EmailMessage = {
  to: "ana@example.test",
  subject: "Verify your email",
  text: "Open https://example.test/verify?t=1",
};

function envFor(
  transport: "outbox" | "resend",
  appEnv: "local" | "ci" | "preview",
): EmailSenderEnv {
  return transport === "outbox"
    ? { APP_ENV: appEnv, EMAIL_TRANSPORT: "outbox" }
    : {
        APP_ENV: appEnv,
        EMAIL_TRANSPORT: "resend",
        RESEND_API_KEY: "FAKE_KEY_NOT_REAL_0000",
        EMAIL_FROM: "Nutrelia <noreply@example.test>",
      };
}

function store(): OutboxStore & { readonly added: EmailMessage[] } {
  const added: EmailMessage[] = [];
  return {
    added,
    add: (item) => {
      added.push(item);
      return Promise.resolve();
    },
  };
}

let consoleError: MockInstance<typeof console.error>;
beforeEach(() => {
  consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
  providerSend.mockReset();
  providerSend.mockResolvedValue({ ok: true, data: null });
});

afterEach(() => {
  vi.restoreAllMocks();
});

// NUT-98 AC-2 changed the contract on the preview: Resend now sends only to the provider's test
// sinks, a reserved domain such as example.test goes to the outbox alone. The rows that expect a
// provider call on the preview therefore address a sink; the reserved-domain case has its own rows
// in the AC-2 block below.
const PREVIEW_SINK = "delivered+t1@resend.dev";
function recipientFor(appEnv: string): string {
  return appEnv === "preview" ? PREVIEW_SINK : message.to;
}

// Provider calls and outbox rows per send, for every EMAIL_TRANSPORT x APP_ENV pair (AC-1..AC-3, AC-5).
const TABLE = [
  ["outbox", "local", 0, 1],
  ["outbox", "ci", 0, 1],
  ["outbox", "preview", 0, 1],
  ["resend", "local", 1, 0],
  ["resend", "ci", 1, 0],
  ["resend", "preview", 1, 1],
] as const;

describe("createEmailSender decision table", () => {
  it.each(TABLE)(
    "AC-1/2/3/5 %s on %s: %i provider call(s), %i outbox row(s) per send",
    async (transport, appEnv, calls, rows) => {
      const outbox = store();
      const result = await createEmailSender(envFor(transport, appEnv), outbox).send({
        ...message,
        to: recipientFor(appEnv),
      });
      expect(result).toEqual({ ok: true, data: null });
      expect(providerSend).toHaveBeenCalledTimes(calls);
      expect(outbox.added).toHaveLength(rows);
    },
  );

  it("AC-3 does not write a second copy on preview with the outbox transport, also in parallel", async () => {
    const outbox = store();
    const sender = createEmailSender(envFor("outbox", "preview"), outbox);
    await Promise.all(Array.from({ length: 20 }, () => sender.send(message)));
    expect(outbox.added).toHaveLength(20);
  });

  it("AC-5 writes no row after a provider failure off preview", async () => {
    providerSend.mockResolvedValue({ ok: false, error: { code: "INTERNAL", message: "x" } });
    const outbox = store();
    const result = await createEmailSender(envFor("resend", "ci"), outbox).send(message);
    expect(result.ok).toBe(false);
    expect(outbox.added).toHaveLength(0);
  });

  it("AC-3 keeps the copy when the provider fails on preview", async () => {
    providerSend.mockResolvedValue({ ok: false, error: { code: "INTERNAL", message: "x" } });
    const outbox = store();
    const copy = { ...message, to: PREVIEW_SINK };
    const result = await createEmailSender(envFor("resend", "preview"), outbox).send(copy);
    expect(result.ok).toBe(false);
    expect(outbox.added).toEqual([copy]);
  });
});

describe("createEmailSender validation at the port", () => {
  it.each(TABLE)("%s on %s: a bad message writes no row and calls no provider", async (t, e) => {
    const outbox = store();
    const sender = createEmailSender(envFor(t, e), outbox);
    const result = await sender.send({ ...message, to: "a@example.test\r\nBcc: x@example.test" });
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
    expect(providerSend).not.toHaveBeenCalled();
    expect(outbox.added).toHaveLength(0);
  });
});

// AC-2 (C45): on the preview only made-up recipients are served, whatever the transport. The row
// counts of the decision table in architecture section 8 "Routing when APP_ENV=preview".
describe("createEmailSender on the preview: synthetic recipients only (AC-2)", () => {
  const SINK = "delivered+t1@resend.dev";
  const RESERVED = "ana@example.test";
  const REAL = "ana.real@gmail.com";

  // [transport, recipient, provider calls, outbox rows, ok]
  const PREVIEW_TABLE = [
    ["outbox", SINK, 0, 1, true],
    ["outbox", RESERVED, 0, 1, true],
    ["outbox", REAL, 0, 0, false],
    ["resend", SINK, 1, 1, true],
    ["resend", RESERVED, 0, 1, true],
    ["resend", REAL, 0, 0, false],
  ] as const;

  it.each(PREVIEW_TABLE)(
    "AC-2 %s to %s: %i provider call(s), %i outbox row(s), ok=%s",
    async (transport, to, calls, rows, accepted) => {
      const outbox = store();
      const result = await createEmailSender(envFor(transport, "preview"), outbox).send({
        ...message,
        to,
      });
      expect(result.ok).toBe(accepted);
      expect(providerSend).toHaveBeenCalledTimes(calls);
      expect(outbox.added).toHaveLength(rows);
    },
  );

  it.each(["outbox", "resend"] as const)(
    "AC-2 %s: a real-looking recipient gets a typed VALIDATION failure on the to field, never ok",
    async (transport) => {
      const result = await createEmailSender(envFor(transport, "preview"), store()).send({
        ...message,
        to: "a@gmail.com",
      });
      expect(result).toMatchObject({
        ok: false,
        error: { code: "VALIDATION", fieldErrors: { to: ["Email.recipientNotAllowed"] } },
      });
    },
  );

  it.each(["outbox", "resend"] as const)(
    "AC-2 %s: the refusal writes one fixed OPS_EVENTS log line with no address, domain or subject",
    async (transport) => {
      const subject = "QA98_SUBJ_SENTINEL";
      const result = await createEmailSender(envFor(transport, "preview"), store()).send({
        ...message,
        to: "qa98_addr_sentinel@gmail.com",
        subject,
      });
      // C100: one fixed OPS_EVENTS line (architecture 9.3), level error, no other field.
      expect(consoleError).toHaveBeenCalledExactlyOnceWith(
        JSON.stringify({ level: "error", event: "email.preview.recipient_refused" }),
      );
      const text = JSON.stringify([consoleError.mock.calls, result]);
      for (const secret of ["qa98_addr_sentinel", "gmail", subject]) {
        expect(text).not.toContain(secret);
      }
    },
  );

  it("AC-2 stores a reserved-domain address as written, case included", async () => {
    const outbox = store();
    await createEmailSender(envFor("resend", "preview"), outbox).send({
      ...message,
      to: "A@Example.ORG",
    });
    expect(outbox.added.map((row) => row.to)).toEqual(["A@Example.ORG"]);
  });

  it("AC-2 keeps the outbox copy and the provider result for a test sink when the provider fails", async () => {
    providerSend.mockResolvedValue({ ok: false, error: { code: "INTERNAL", message: "x" } });
    const outbox = store();
    const result = await createEmailSender(envFor("resend", "preview"), outbox).send({
      ...message,
      to: SINK,
    });
    expect(result.ok).toBe(false);
    expect(outbox.added).toHaveLength(1);
  });

  it("AC-2 validates first: a bad message reports its own fields, never the recipient refusal", async () => {
    const result = await createEmailSender(envFor("outbox", "preview"), store()).send({
      ...message,
      to: "a@gmail.com",
      subject: "",
    });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", fieldErrors: { subject: ["Email.fieldInvalid"] } },
    });
    expect(consoleError).not.toHaveBeenCalled();
  });

  it.each(["outbox", "resend"] as const)(
    "AC-2 %s: local and CI keep every message, real-looking ones included",
    async (transport) => {
      for (const appEnv of ["local", "ci"] as const) {
        const outbox = store();
        const result = await createEmailSender(envFor(transport, appEnv), outbox).send({
          ...message,
          to: "a@example.co.uk",
        });
        expect(result.ok).toBe(true);
        expect(consoleError).not.toHaveBeenCalled();
        expect(outbox.added).toHaveLength(transport === "outbox" ? 1 : 0);
      }
    },
  );

  it("AC-2 refuses 20 parallel real-looking sends and serves the synthetic ones", async () => {
    const outbox = store();
    const sender = createEmailSender(envFor("resend", "preview"), outbox);
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        sender.send({ ...message, to: index % 2 === 0 ? SINK : "a@gmail.com" }),
      ),
    );
    expect(results.filter((result) => result.ok)).toHaveLength(10);
    expect(providerSend).toHaveBeenCalledTimes(10);
    expect(outbox.added).toHaveLength(10);
  });
});
