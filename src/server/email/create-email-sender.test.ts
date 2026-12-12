import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Env } from "@/server/config/env";
import { createEmailSender } from "./create-email-sender";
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

const databaseUrls = {
  DATABASE_URL: "postgresql://u:p@localhost:5432/app",
  DATABASE_URL_UNPOOLED: "postgresql://u:p@localhost:5432/app",
} as const;

function envFor(transport: "outbox" | "resend", appEnv: "local" | "ci" | "preview"): Env {
  return transport === "outbox"
    ? { APP_ENV: appEnv, EMAIL_TRANSPORT: "outbox", ...databaseUrls }
    : {
        APP_ENV: appEnv,
        EMAIL_TRANSPORT: "resend",
        RESEND_API_KEY: "FAKE_KEY_NOT_REAL_0000",
        EMAIL_FROM: "Nutrelia <noreply@example.test>",
        ...databaseUrls,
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

beforeEach(() => {
  providerSend.mockReset();
  providerSend.mockResolvedValue({ ok: true, data: null });
});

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
      const result = await createEmailSender(envFor(transport, appEnv), outbox).send(message);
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
    const result = await createEmailSender(envFor("resend", "preview"), outbox).send(message);
    expect(result.ok).toBe(false);
    expect(outbox.added).toEqual([message]);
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
