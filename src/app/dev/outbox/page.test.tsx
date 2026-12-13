import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import messages from "@/messages/en.json";

const { getEnv, notFound, connection, listOutboxMessages } = vi.hoisted(() => ({
  getEnv: vi.fn<() => { APP_ENV: string; EMAIL_TRANSPORT: string }>(),
  notFound: vi.fn((): never => {
    throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
  }),
  connection: vi.fn(() => Promise.resolve()),
  listOutboxMessages: vi.fn(),
}));

vi.mock("@/server/config/env", () => ({ getEnv }));
vi.mock("next/navigation", () => ({ notFound }));
vi.mock("next/server", () => ({ connection }));
vi.mock("@/server/services/outbox", () => ({ listOutboxMessages }));
vi.mock("next-intl/server", () => ({
  getTranslations: (namespace: string) =>
    Promise.resolve((key: string) => {
      const value = [namespace, ...key.split(".")].reduce<unknown>(
        (node, part) =>
          typeof node === "object" && node !== null ? Reflect.get(node, part) : undefined,
        messages,
      );
      return typeof value === "string" ? value : `missing:${namespace}.${key}`;
    }),
}));

const { default: OutboxPage, generateMetadata } = await import("./page");

const row = (overrides: Partial<Record<string, unknown>> = {}) => ({
  id: 1,
  toAddress: "ana@example.test",
  subject: "Verify your email",
  bodyText: "Open https://example.test/verify?token=abc.",
  createdAt: new Date("2026-12-10T09:30:00Z"),
  ...overrides,
});

async function html(): Promise<string> {
  return renderToStaticMarkup(await OutboxPage());
}

beforeEach(() => {
  getEnv.mockReset();
  notFound.mockClear();
  listOutboxMessages.mockReset();
  listOutboxMessages.mockResolvedValue([]);
});

// The decision table of NUT-13: EMAIL_TRANSPORT x APP_ENV.
const GATE = [
  ["outbox", "local", true],
  ["outbox", "ci", true],
  ["outbox", "preview", true],
  ["resend", "local", false],
  ["resend", "ci", false],
  ["resend", "preview", true],
] as const;

describe("/dev/outbox gate (AC-4, AC-5)", () => {
  it.each(GATE)("%s on %s: open=%s", async (transport, appEnv, open) => {
    getEnv.mockReturnValue({ APP_ENV: appEnv, EMAIL_TRANSPORT: transport });
    if (open) {
      await expect(OutboxPage()).resolves.toBeTruthy();
      expect(notFound).not.toHaveBeenCalled();
    } else {
      await expect(OutboxPage()).rejects.toThrow("404");
      // A closed page has the title of any unknown URL, and metadata must not throw (see the page comment).
      await expect(generateMetadata()).resolves.toEqual({ title: "Page not found" });
    }
  });

  it("AC-5 answers 404 before it reads any message when the gate is closed", async () => {
    getEnv.mockReturnValue({ APP_ENV: "ci", EMAIL_TRANSPORT: "resend" });
    await expect(OutboxPage()).rejects.toThrow("404");
    expect(listOutboxMessages).not.toHaveBeenCalled();
  });

  it("AC-5 opts into per-request rendering before it decides", async () => {
    getEnv.mockReturnValue({ APP_ENV: "ci", EMAIL_TRANSPORT: "resend" });
    await expect(OutboxPage()).rejects.toThrow("404");
    expect(connection).toHaveBeenCalled();
  });

  it("AC-4 asks search engines not to index the page", async () => {
    getEnv.mockReturnValue({ APP_ENV: "ci", EMAIL_TRANSPORT: "outbox" });
    await expect(generateMetadata()).resolves.toMatchObject({
      title: messages.Outbox.title,
      robots: { index: false, follow: false },
    });
  });
});

describe("/dev/outbox content (AC-4)", () => {
  beforeEach(() => {
    getEnv.mockReturnValue({ APP_ENV: "ci", EMAIL_TRANSPORT: "outbox" });
  });

  it("AC-4 shows No messages yet and no table when the outbox is empty", async () => {
    const markup = await html();
    expect(markup).toContain("No messages yet");
    expect(markup).not.toContain("<table");
    expect(markup.match(/<h1/g)).toHaveLength(1);
  });

  it("AC-4 shows a semantic table with caption, header cells and the row values", async () => {
    listOutboxMessages.mockResolvedValue([row()]);
    const markup = await html();
    expect(markup).toContain("<caption");
    expect(markup.match(/<th /g)).toHaveLength(4);
    expect(markup).toContain('scope="col"');
    expect(markup).toContain("ana@example.test");
    expect(markup).toContain("Verify your email");
    expect(markup).toContain(
      '<time dateTime="2026-12-10T09:30:00.000Z">10 Dec 2026, 09:30 UTC</time>',
    );
  });

  it("AC-4 says the list is capped at the newest 100", async () => {
    listOutboxMessages.mockResolvedValue([row()]);
    expect(await html()).toContain("Shows the newest 100 messages at most.");
  });

  it("AC-4 renders rows in the order the service returns them", async () => {
    listOutboxMessages.mockResolvedValue([
      row({ id: 3, subject: "Msg three" }),
      row({ id: 2, subject: "Msg two" }),
      row({ id: 1, subject: "Msg one" }),
    ]);
    const markup = await html();
    expect(markup.indexOf("Msg three")).toBeLessThan(markup.indexOf("Msg two"));
    expect(markup.indexOf("Msg two")).toBeLessThan(markup.indexOf("Msg one"));
  });

  it("AC-4 links http and https URLs safely and leaves other text plain", async () => {
    listOutboxMessages.mockResolvedValue([
      row({
        bodyText:
          "Go https://example.test/a?x=1&y=2. Not links: mailto:ana@example.test www.example.test javascript:alert(1)",
      }),
    ]);
    const markup = await html();
    expect(markup).toContain(
      '<a href="https://example.test/a?x=1&amp;y=2" rel="noopener noreferrer"',
    );
    expect(markup.match(/<a /g)).toHaveLength(1);
    expect(markup).toContain("mailto:ana@example.test www.example.test javascript:alert(1)");
  });

  it("AC-4 shows HTML in the body, subject and address as text", async () => {
    const attack = '<script>window.__xss=1</script><img src=x onerror="window.__xss=1">';
    listOutboxMessages.mockResolvedValue([
      row({ bodyText: attack, subject: attack, toAddress: attack }),
    ]);
    const markup = await html();
    expect(markup).not.toContain("<script");
    expect(markup).not.toContain("<img");
    expect(markup).toContain("&lt;script&gt;window.__xss=1&lt;/script&gt;");
  });

  it("AC-4 keeps an attribute break-out attempt inside the link text boundary", async () => {
    listOutboxMessages.mockResolvedValue([
      row({ bodyText: 'https://example.test/"onmouseover="window.__xss=1' }),
    ]);
    const markup = await html();
    expect(markup).not.toMatch(/<a [^>]*onmouseover/);
  });
});
