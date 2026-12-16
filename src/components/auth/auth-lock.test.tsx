import { createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useForm } from "react-hook-form";
import { describe, expect, it } from "vitest";
import messages from "@/messages/en.json";
import { AuthErrorSummary } from "./auth-error-summary";
import { AuthSubmitButton } from "./auth-submit-button";
import { PasswordField } from "./password-field";

// NUT-97 AC-1, UX 4.7.2: the pieces of the locked log-in form, as markup. The moves (focus, a press
// ignored, Enter ignored, the lock ending on reload) are covered end to end.

const t = messages.Auth.login;
const LOCK_ID = "lock-alert";

function Password({ lockedBy }: { readonly lockedBy?: string }) {
  const { control } = useForm({ defaultValues: { password: "kept-value" } });
  return (
    <PasswordField
      control={control}
      name="password"
      label="Password"
      showLabel="Show password"
      autoComplete="current-password"
      announceError
      lockedBy={lockedBy}
    />
  );
}

function input(html: string): string {
  return /<input[^>]*name="password"[^>]*>/.exec(html)?.[0] ?? "";
}

function toggle(html: string): string {
  return /<button[^>]*aria-label="Show password"[^>]*>/.exec(html)?.[0] ?? "";
}

describe("the locked password field", () => {
  it("is natively disabled, keeps its value and points at the alert (UX 4.7.2)", () => {
    const tag = input(renderToStaticMarkup(<Password lockedBy={LOCK_ID} />));
    expect(tag).toContain(' disabled=""');
    expect(tag).toContain('value="kept-value"');
    expect(tag).toContain(`aria-describedby="${LOCK_ID}"`);
  });

  it("has its Show password toggle disabled, so it leaves the tab order, and shows the value hidden (UX 4.7.2, QLT-05, DEF-031)", () => {
    const html = renderToStaticMarkup(<Password lockedBy={LOCK_ID} />);
    expect(toggle(html)).toContain(' disabled=""');
    expect(toggle(html)).toContain('aria-pressed="false"');
    expect(input(html)).toContain('type="password"');
  });

  it("has its Show password toggle enabled when not locked (UX 4.7.3)", () => {
    expect(toggle(renderToStaticMarkup(<Password />))).not.toContain(' disabled=""');
  });

  it("is an ordinary enabled field when not locked", () => {
    const tag = input(renderToStaticMarkup(<Password />));
    expect(tag).not.toContain(' disabled=""');
    expect(tag).not.toContain("aria-describedby");
  });
});

describe("the locked submit button", () => {
  const button = (lockedBy?: string, busy = false) =>
    renderToStaticMarkup(
      <AuthSubmitButton
        ref={createRef<HTMLButtonElement>()}
        busy={busy}
        label={t.submit}
        busyLabel={t.submitting}
        lockedBy={lockedBy}
      />,
    );

  it("is aria-disabled but not disabled, keeps its label, no spinner, and points at the alert", () => {
    const html = button(LOCK_ID);
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toContain(' disabled=""');
    expect(html).toContain(`aria-describedby="${LOCK_ID}"`);
    expect(html).toContain(`>${t.submit}</button>`);
    expect(html).not.toContain("animate-spin");
  });

  it("is a plain enabled button when not locked", () => {
    const html = button();
    expect(html).not.toContain("aria-disabled=");
    expect(html).not.toContain("aria-describedby");
  });
});

describe("the lock alert", () => {
  const labels = {
    summaryTitle: t.summaryTitle,
    internal: t.errors.internal,
    rateLimited: t.errors.rateLimited,
  };

  it("is one role=alert with the final lock text and no countdown or reset control", () => {
    const html = renderToStaticMarkup(
      <AuthErrorSummary
        ref={createRef<HTMLDivElement>()}
        summary="rateLimited"
        items={[]}
        labels={labels}
        id={LOCK_ID}
      />,
    );
    expect(html.match(/role="alert"/g)).toHaveLength(1);
    expect(html).toContain(`id="${LOCK_ID}"`);
    expect(html).toContain("Too many tries. For your safety, log in is paused for 15 minutes.");
    expect(html).not.toMatch(/\d+:\d\d|countdown|<button|<a /i);
  });

  it("falls back to the server-failure text if a form gave no lock text", () => {
    const html = renderToStaticMarkup(
      <AuthErrorSummary
        ref={createRef<HTMLDivElement>()}
        summary="rateLimited"
        items={[]}
        labels={{ summaryTitle: "s", internal: "Server failed." }}
      />,
    );
    expect(html).toContain("Server failed.");
  });
});
