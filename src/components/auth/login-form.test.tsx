import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import messages from "@/messages/en.json";
import type { LoginFormLabels } from "./login-labels";

// AC-3, AC-4, AC-9 (UX section 4.4): the form as first rendered, before any interaction. Behaviour
// after input (validation on blur, the refusal texts, focus, the busy state) is covered end to end.

vi.mock("@/actions/auth", () => ({ loginAction: vi.fn() }));

const { LoginForm } = await import("./login-form");

const t = messages.Auth.login;
const labels: LoginFormLabels = {
  identifier: { label: t.fields.identifier.label },
  password: { label: t.fields.password.label, show: t.fields.password.show },
  allRequired: messages.Auth.allFieldsRequired,
  submit: t.submit,
  submitting: t.submitting,
  summaryTitle: t.summaryTitle,
  errors: {
    identifierRequired: t.errors.identifierRequired,
    passwordRequired: t.errors.passwordRequired,
  },
  invalidCredentials: t.errors.invalidCredentials,
  rateLimited: t.errors.rateLimited,
  internal: t.errors.internal,
};

const html = renderToStaticMarkup(<LoginForm labels={labels} />);

describe("LoginForm, first render", () => {
  it("does not post credentials in the address if submitted before the page is interactive (SEC-03)", () => {
    expect(html).toMatch(/<form[^>]*method="post"/);
    expect(html).toMatch(/<form[^>]*noValidate/);
  });

  it("has exactly two inputs, in tab order: User ID or email, then Password", () => {
    const inputs = [...html.matchAll(/<input[^>]*>/g)].map((match) => match[0]);
    expect(inputs).toHaveLength(2);
    expect(inputs[0]).toContain('name="identifier"');
    expect(inputs[1]).toContain('name="password"');
  });

  it("labels each input above it and links the label to it (AC-9)", () => {
    expect(html).toMatch(/<label[^>]*>User ID or email<\/label>/);
    expect(html).toMatch(/<label[^>]*>Password<\/label>/);
    for (const match of html.matchAll(/<label[^>]*for="([^"]+)"/g)) {
      expect(html).toContain(`id="${match[1] ?? ""}"`);
    }
    expect(html.indexOf("User ID or email")).toBeLessThan(html.indexOf('name="identifier"'));
  });

  it("uses the autocomplete tokens password managers look for, never off (AC-9)", () => {
    expect(html).toContain('autoComplete="username"');
    expect(html).toContain('autoComplete="current-password"');
    expect(html).not.toMatch(/autoComplete="(off|new-password)"/);
    expect(html).toContain('type="password"');
    // The identifier may be a User ID, so it is plain text, not an email input.
    expect(html).not.toContain('type="email"');
  });

  it("keeps the browser from capitalising or correcting the identifier (AC-9)", () => {
    expect(html.match(/autoCapitalize="none"/g)).toHaveLength(1);
    expect(html.match(/spellCheck="false"/g)).toHaveLength(1);
  });

  it("does not block pasting and sets no maximum length on either field (WCAG 3.3.8)", () => {
    expect(html).not.toMatch(/maxLength|onPaste|onDrop/i);
  });

  it("has a show-password button that is a real button with a constant name and aria-pressed (AC-9)", () => {
    const button = html.match(/<button[^>]*aria-pressed[^>]*>/)?.[0] ?? "";
    expect(button).toContain('type="button"');
    expect(button).toContain('aria-pressed="false"');
    expect(button).toContain(`aria-label="${t.fields.password.show}"`);
  });

  it("has one submit button, not busy, named Log in", () => {
    const submit = html.match(/<button[^>]*type="submit"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    expect(submit).toContain("Log in");
    expect(submit).not.toMatch(/\sdisabled(=|\s|>)/);
    expect(submit).toContain('aria-busy="false"');
    expect(html.match(/type="submit"/g)).toHaveLength(1);
  });

  it("shows no error and no alert before any input (AC-9)", () => {
    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain('aria-invalid="true"');
  });

  it("has no checkbox, no strength meter, no forgot-password link and no toast: those stories are later", () => {
    expect(html).not.toMatch(/type="checkbox"|role="checkbox"/);
    expect(html).not.toContain('role="meter"');
    expect(html).not.toMatch(/forgot|href=/i);
    expect(html).not.toMatch(/sonner|role="status"/i);
  });
});

describe("LoginForm, required-field convention (NUT-107, UX 4.5 R-1)", () => {
  it("marks each of the 2 inputs aria-required and uses no native required", () => {
    const inputs = [...html.matchAll(/<input[^>]*>/g)].map((match) => match[0]);
    expect(inputs).toHaveLength(2);
    for (const input of inputs) expect(input).toContain('aria-required="true"');
    expect(html.match(/aria-required/g)).toHaveLength(2);
    expect(html).not.toMatch(/\srequired(=|\s|>)/i);
  });

  it("says once, in a plain paragraph directly above the first field, that all fields are required", () => {
    const line = messages.Auth.allFieldsRequired;
    expect(line).toBe("All fields are required.");
    expect(html.split(line)).toHaveLength(2);
    const paragraph = /<p[^>]*>All fields are required\.<\/p>/.exec(html);
    expect(paragraph).not.toBeNull();
    expect(html.indexOf(line)).toBeLessThan(html.indexOf('name="identifier"'));
    // Nothing but the line sits between the form tag and the first field (no summary on first paint).
    const between = html.slice(html.indexOf("<form"), html.indexOf('data-slot="field"'));
    expect(between).not.toMatch(/<(input|button|a)[\s>]/);
  });

  it("is not a live region, not focusable and has no asterisk", () => {
    const paragraph = /<p[^>]*>All fields are required\.<\/p>/.exec(html)?.[0] ?? "";
    expect(paragraph).not.toMatch(/role=|aria-|tabIndex/);
    // The visible text only: Tailwind class names such as `*:w-full` are not shown to anyone.
    expect(html.replaceAll(/<[^>]*>/g, " ")).not.toContain("*");
  });
});
