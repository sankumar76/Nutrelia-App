import { describe, expect, it, vi } from "vitest";
import { validateMessage } from "./email-sender";
import { createResendAdapter, type ResendClient } from "./resend-adapter";
import { buildVerificationMail } from "./verification-mail";

// NUT-117 AC-2: the verification mail (link shape, body cap, stable idempotency key, retry).

vi.mock("@/server/log/log-event", () => ({ logError: vi.fn() }));

const INPUT = {
  to: "sana@example.test",
  // Synthetic and not shaped like a JWT, so secret scanners stay quiet; the builder never parses it.
  token: "header.payload.signature",
  baseUrl: "https://nutrelia.example.test",
};
const MAX_BODY_BYTES = 20_000;

describe("buildVerificationMail", () => {
  it("is addressed to the account and links to /verify-email with the token in the fragment", () => {
    const mail = buildVerificationMail(INPUT);
    expect(mail.to).toBe(INPUT.to);
    expect(mail.text).toContain(`https://nutrelia.example.test/verify-email#token=${INPUT.token}`);
    expect(mail.text).not.toContain("?token=");
    expect(mail.text).not.toContain("{link}");
    expect(mail.text).toContain("24 hours");
  });

  it("passes the sender's validation and stays within 20,000 bytes with the longest token", () => {
    const mail = buildVerificationMail({ ...INPUT, token: `a.b.${"c".repeat(2044)}` });
    expect(validateMessage(mail).ok).toBe(true);
    expect(Buffer.byteLength(mail.text, "utf8")).toBeLessThanOrEqual(MAX_BODY_BYTES);
  });

  it("gives one logical message one key, and another token another key (C43)", () => {
    const first = buildVerificationMail(INPUT);
    expect(buildVerificationMail(INPUT).idempotencyKey).toBe(first.idempotencyKey);
    expect(buildVerificationMail({ ...INPUT, token: `${INPUT.token}x` }).idempotencyKey).not.toBe(
      first.idempotencyKey,
    );
  });

  it("keeps the key opaque: neither the token nor the address is in it", () => {
    const { idempotencyKey = "" } = buildVerificationMail(INPUT);
    expect(idempotencyKey).toMatch(/^verify\/[A-Za-z0-9_-]{43}$/);
    for (const part of [INPUT.token, ...INPUT.token.split("."), INPUT.to, "sana"]) {
      expect(idempotencyKey).not.toContain(part);
    }
  });

  it("reuses the key on a retry, and a conflict answer from the provider is an error Result", async () => {
    const keys: (string | undefined)[] = [];
    const answers = [
      { data: null, error: { name: "application_error", statusCode: 500 } },
      { data: null, error: { name: "invalid_idempotent_request", statusCode: 409 } },
    ];
    const client: ResendClient = {
      emails: {
        send: (_payload, options) => {
          keys.push(options?.idempotencyKey);
          return Promise.resolve(answers[keys.length - 1]);
        },
      },
    };
    const sender = createResendAdapter({ apiKey: "test-key", from: "a@example.test", client });
    const mail = buildVerificationMail(INPUT);

    await expect(sender.send(mail)).resolves.toMatchObject({ ok: false });
    await expect(sender.send(mail)).resolves.toMatchObject({ ok: false });
    expect(keys).toEqual([mail.idempotencyKey, mail.idempotencyKey]);
  });
});
