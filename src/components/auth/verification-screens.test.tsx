import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import messages from "@/messages/en.json";
import { cooldownText, secondsLeft, sendOutcome } from "./resend-state";

// NUT-117 AC-3 to AC-6, AC-8 and AC-10: the first render of the verification screens and the pure
// rules behind them. Behaviour after input (countdown, focus, states) is covered end to end.

vi.mock("@/actions/auth", () => ({
  resendVerificationAction: vi.fn(),
  verifyEmailAction: vi.fn(),
}));
vi.mock("next-intl/server", async () =>
  (await import("../../../tests/support/intl")).intlServerMock(),
);

const { CheckEmail } = await import("./check-email");
const { ResendView } = await import("./resend-view");
const { SendNewLinkForm } = await import("./send-new-link-form");
const { UnverifiedBanner } = await import("./unverified-banner");
const { VerifyEmailScreen } = await import("./verify-email-screen");
const { viewAfterVerify } = await import("./use-verify-link");
const { loadBannerLabels, loadCheckEmailLabels, loadVerifyEmailLabels } =
  await import("./load-verification-labels");

const t = messages.Auth.verification;
const EMAIL = "sana@example.test";
const OTHER = "existing.person@example.test";

const checkEmailLabels = await loadCheckEmailLabels();
const bannerLabels = await loadBannerLabels(EMAIL);

const checkEmail = (email: string, showMailboxNote = false): string =>
  renderToStaticMarkup(
    <CheckEmail email={email} labels={checkEmailLabels} showMailboxNote={showMailboxNote} />,
  );
const textOf = (html: string): string => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("Check your email (AC-8)", () => {
  const html = checkEmail(EMAIL);

  it("has one H1 that can take focus, the neutral sentence and the address in bold", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toMatch(/<h1 tabindex="-1">Check your email<\/h1>/);
    expect(textOf(html)).toContain(t.checkEmail.next);
    expect(html).toContain(`>${EMAIL}</strong>`);
  });

  it("words the paragraphs the same for a new and an existing address (byte for byte)", () => {
    expect(checkEmail(OTHER).replaceAll(OTHER, EMAIL)).toBe(html);
  });

  it("offers only the resend control: no mail app button and no change-email link", () => {
    expect(html).not.toContain("Open my email app");
    expect(html).not.toContain("Change it");
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).not.toContain("<a ");
  });

  it("starts in the cooldown: aria-disabled, never disabled, with the countdown hidden from readers", () => {
    expect(html).toMatch(/<button[^>]*aria-disabled="true"/);
    expect(html).not.toMatch(/<button[^>]*\sdisabled=""/);
    expect(html).toMatch(/<p aria-hidden="true"[^>]*>You can ask again in 60 seconds\.<\/p>/);
    expect(html).toMatch(/<p role="status"[^>]*><\/p>/);
  });

  it("shows the test mailbox note only when told to, as a plain note", () => {
    expect(html).not.toContain("/dev/outbox");
    expect(html).not.toContain('data-slot="test-mailbox-note"');
    const withNote = checkEmail(EMAIL, true);
    expect(withNote).toContain('href="/dev/outbox"');
    expect(textOf(withNote)).toContain("Test version: no real email is sent.");
    expect(withNote).not.toContain('role="alert"');
  });

  it("builds the document title with the application name", () => {
    expect(checkEmailLabels.documentTitle).toBe("Check your email | Nutrelia");
  });
});

describe("the unverified banner (AC-10)", () => {
  const html = renderToStaticMarkup(
    <UnverifiedBanner email={EMAIL} labels={bannerLabels} showMailboxNote={false} />,
  );

  it("is a section named by its title, not an alert, and cannot be dismissed", () => {
    const id = /<section aria-labelledby="([^"]+)"/.exec(html)?.[1] ?? "";
    expect(html).toContain(`id="${id}"`);
    expect(textOf(html)).toContain(t.banner.title);
    expect(html).not.toContain('role="alert"');
    expect(html.match(/<button/g)).toHaveLength(1);
  });

  it("starts with the button enabled: the cooldown begins only after a press", () => {
    expect(html).toMatch(/<button[^>]*aria-disabled="false"/);
    expect(html).not.toContain('data-slot="resend-countdown"');
    expect(html).toMatch(/<p role="status"[^>]*><\/p>/);
  });

  it("names the address in the status text it will announce", () => {
    expect(bannerLabels.resend.sent).toBe(`A new link is on its way to ${EMAIL}.`);
  });

  it("shows the test mailbox note only when told to, as a plain note", () => {
    expect(html).not.toContain("/dev/outbox");
    expect(html).not.toContain('data-slot="test-mailbox-note"');
    const withNote = renderToStaticMarkup(
      <UnverifiedBanner email={EMAIL} labels={bannerLabels} showMailboxNote />,
    );
    expect(withNote).toContain('href="/dev/outbox"');
    expect(textOf(withNote)).toContain("Test version: no real email is sent.");
    expect(withNote).not.toContain('role="alert"');
  });
});

describe("where a refusal or a failure of the resend is said (AC-10, ux-spec 4.8.2 and 4.9.1)", () => {
  const view = (messagesIn: "alert" | "status", error: "rateLimited" | "failed"): string =>
    renderToStaticMarkup(
      <ResendView
        sending={false}
        seconds={0}
        notice="none"
        error={error}
        press={() => undefined}
        labels={bannerLabels.resend}
        messages={messagesIn}
      />,
    );
  const statusOf = (html: string): string =>
    /<p role="status"[^>]*>(.*?)<\/p>/.exec(html)?.[1] ?? "";
  const cases = [
    ["rateLimited", t.errors.rateLimited],
    ["failed", t.errors.internal],
  ] as const;

  it.each(cases)(
    "says %s in the one polite status region on the banner, with no alert",
    (error, text) => {
      const html = view("status", error);
      expect(statusOf(html)).toBe(text);
      expect(html).not.toContain('role="alert"');
      expect(html.match(/role="status"/g)).toHaveLength(1);
    },
  );

  it.each(cases)("says %s in an alert on Check your email, and not twice", (error, text) => {
    const html = view("alert", error);
    expect(html).toContain('role="alert"');
    expect(textOf(html)).toContain(text);
    expect(statusOf(html)).toBe("");
  });
});

describe("Send a new link, for whom it asks (AC-6 session-email rule)", () => {
  const form = async (signedIn: boolean, sessionEmail?: string): Promise<string> =>
    renderToStaticMarkup(
      <SendNewLinkForm
        labels={(await loadVerifyEmailLabels(signedIn)).sendNew}
        focusHeading={false}
        sessionEmail={sessionEmail}
        onSent={() => undefined}
      />,
    );

  it("asks a guest for the address", async () => {
    const html = await form(false);
    expect(html).toContain('type="email"');
    expect(textOf(html)).toContain(t.sendNew.intro);
  });

  it("names the session address to a signed-in unverified person, with no field", async () => {
    const html = await form(true, EMAIL);
    expect(html).not.toContain("<input");
    expect(html).toContain(`>${EMAIL}</strong>`);
    expect(textOf(html)).not.toContain(t.sendNew.intro);
    expect(textOf(html)).toContain(t.sendNew.submit);
  });
});

describe("/verify-email before the fragment is read (AC-3)", () => {
  it("shows nothing", async () => {
    const labels = await loadVerifyEmailLabels(false);
    expect(
      renderToStaticMarkup(
        <VerifyEmailScreen labels={labels} signedIn={false} showMailboxNote={false} />,
      ),
    ).toBe("");
  });

  it("offers the Diary to a visitor with a session and log-in to a guest (AC-3)", async () => {
    expect((await loadVerifyEmailLabels(true)).confirmed.action).toBe("Go to my diary");
    expect((await loadVerifyEmailLabels(false)).confirmed.action).toBe("Log in");
  });
});

describe("the state after the token was posted (AC-3 to AC-5)", () => {
  const failure = (code: "VALIDATION" | "INTERNAL") =>
    ({ result: { ok: false, error: { code, message: "x" } } }) as const;

  it("is confirmed, expired for any refused link, or a retry after a fault", () => {
    expect(viewAfterVerify({ result: { ok: true, data: null } }, "a.b.c")).toEqual({
      kind: "confirmed",
    });
    expect(viewAfterVerify(failure("VALIDATION"), "a.b.c")).toEqual({ kind: "expired" });
    for (const settled of [failure("INTERNAL"), { thrown: new Error("offline") }]) {
      expect(viewAfterVerify(settled, "a.b.c")).toEqual({ kind: "failed", token: "a.b.c" });
    }
  });
});

describe("the resend countdown and answers (AC-6)", () => {
  it("counts from the end time, rounding up and never below 0", () => {
    expect(secondsLeft(60_000, 0)).toBe(60);
    expect(secondsLeft(60_000, 1)).toBe(60);
    expect(secondsLeft(60_000, 59_001)).toBe(1);
    expect(secondsLeft(60_000, 60_000)).toBe(0);
    expect(secondsLeft(60_000, 90_000)).toBe(0);
  });

  it("says 'in 1 second' at one", () => {
    expect(cooldownText(1, t.resend)).toBe("You can ask again in 1 second.");
    expect(cooldownText(42, t.resend)).toBe("You can ask again in 42 seconds.");
  });

  it("reads the answer: sent, rate limited or failed", () => {
    expect(sendOutcome({ result: { ok: true, data: null } })).toBe("sent");
    expect(
      sendOutcome({ result: { ok: false, error: { code: "RATE_LIMITED", message: "x" } } }),
    ).toBe("rateLimited");
    expect(sendOutcome({ result: { ok: false, error: { code: "INTERNAL", message: "x" } } })).toBe(
      "failed",
    );
    expect(sendOutcome({ thrown: new Error("offline") })).toBe("failed");
  });
});
