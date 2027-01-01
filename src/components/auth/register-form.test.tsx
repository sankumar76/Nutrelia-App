import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import messages from "@/messages/en.json";
import type { RegisterFormLabels } from "./register-labels";

// AC-1, AC-10 (UX section 4.4): the form as first rendered, before any interaction. Behaviour after
// input (validation on blur, server errors, focus, the busy state) is covered end to end.

vi.mock("@/actions/auth", () => ({ registerAction: vi.fn() }));

const { RegisterForm } = await import("./register-form");

const t = messages.Auth.register;
const labels: RegisterFormLabels = {
  username: { label: t.fields.username.label, hint: t.fields.username.hint },
  email: { label: t.fields.email.label },
  dateOfBirth: { label: t.fields.dateOfBirth.label, hint: t.fields.dateOfBirth.hint },
  password: {
    label: t.fields.password.label,
    hint: t.fields.password.hint,
    show: t.fields.password.show,
  },
  strength: {
    label: t.strength.label,
    text: {
      empty: "Strength: Not entered yet",
      weak: "Strength: Weak",
      fair: "Strength: Fair",
      good: "Strength: Good",
      strong: "Strength: Strong",
    },
  },
  allRequired: messages.Auth.allFieldsRequired,
  submit: t.submit,
  submitting: t.submitting,
  summaryTitle: t.summaryTitle,
  errors: {
    usernameInvalid: t.errors.usernameInvalid,
    usernameTaken: t.errors.usernameTaken,
    emailInvalid: t.errors.emailInvalid,
    dateOfBirthInvalid: t.errors.dateOfBirthInvalid,
    passwordRules: t.errors.passwordRules,
    passwordTooLong: t.errors.passwordTooLong,
    passwordCommon: t.errors.passwordCommon,
  },
  underAge: t.errors.underAge,
  validation: t.errors.validation,
  rateLimited: t.errors.rateLimited,
  conflict: t.errors.conflict,
  internal: t.errors.internal,
};

const html = renderToStaticMarkup(<RegisterForm labels={labels} onRegistered={vi.fn()} />);

describe("RegisterForm, first render", () => {
  it("does not post credentials in the address if submitted before the page is interactive", () => {
    expect(html).toMatch(/<form[^>]*method="post"/);
    expect(html).toMatch(/<form[^>]*noValidate/);
  });

  it("has exactly four inputs, in tab order: User ID, Email, Date of birth, Password (NUT-19, UX 4.4)", () => {
    const inputs = [...html.matchAll(/<input[^>]*>/g)].map((match) => match[0]);
    expect(inputs).toHaveLength(4);
    expect(inputs[0]).toContain('name="username"');
    expect(inputs[1]).toContain('name="email"');
    expect(inputs[2]).toContain('name="dateOfBirth"');
    expect(inputs[3]).toContain('name="password"');
  });

  it("has a native date field with the bday token, a visible hint and no min or max (AC-3, AC-8)", () => {
    const input = [...html.matchAll(/<input[^>]*>/g)].map((match) => match[0])[2] ?? "";
    expect(input).toContain('type="date"');
    expect(input).toContain('autoComplete="bday"');
    expect(input).not.toMatch(/\s(min|max|required)=/);
    expect(html).toMatch(/<label[^>]*>Date of birth<\/label>/);
    expect(html).toContain(t.fields.dateOfBirth.hint);
    const describedBy = /aria-describedby="([^"]+)"/.exec(input)?.[1] ?? "";
    expect(html).toMatch(new RegExp(`id="${describedBy}"[^>]*>${t.fields.dateOfBirth.hint}`));
    expect(html).not.toMatch(/18 and over|saved any of your details/);
  });

  it("gives each input a label, the right type and an autocomplete token", () => {
    expect(html).toMatch(/<label[^>]*>User ID<\/label>/);
    expect(html).toMatch(/<label[^>]*>Email<\/label>/);
    expect(html).toMatch(/<label[^>]*>Password<\/label>/);
    expect(html).toContain('type="email"');
    expect(html).toContain('type="password"');
    expect(html).toContain('autoComplete="username"');
    expect(html).toContain('autoComplete="email"');
    expect(html).toContain('autoComplete="new-password"');
  });

  it("links the label of every input to it", () => {
    for (const match of html.matchAll(/<label[^>]*for="([^"]+)"/g)) {
      expect(html).toContain(`id="${match[1] ?? ""}"`);
    }
  });

  it("shows the User ID and password hints and no error before any input", () => {
    expect(html).toContain(t.fields.username.hint);
    expect(html).toContain(t.fields.password.hint);
    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain('aria-invalid="true"');
  });

  it("has a show-password button that is a real button with a constant name and aria-pressed", () => {
    const button = html.match(/<button[^>]*aria-pressed[^>]*>/)?.[0] ?? "";
    expect(button).toContain('type="button"');
    expect(button).toContain('aria-pressed="false"');
    expect(button).toContain(`aria-label="${t.fields.password.show}"`);
  });

  it("has one submit button, not busy, named Create account", () => {
    const submit = html.match(/<button[^>]*type="submit"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
    expect(submit).toContain("Create account");
    expect(submit).not.toMatch(/\sdisabled(=|\s|>)/);
    expect(submit).toContain('aria-busy="false"');
    expect(html.match(/type="submit"/g)).toHaveLength(1);
  });

  it("renders the strength meter, empty", () => {
    expect(html).toContain('role="meter"');
    expect(html).toContain('aria-valuenow="0"');
  });

  it("has no checkbox, no confirm-password field and no toast", () => {
    expect(html).not.toMatch(/type="checkbox"|role="checkbox"/);
    expect(html.match(/name="password"/g)).toHaveLength(1);
    expect(html).not.toMatch(/sonner|role="status"/i);
  });

  it("keeps the browser from capitalising or correcting the User ID and the email", () => {
    expect(html.match(/autoCapitalize="none"/g)).toHaveLength(2);
    expect(html.match(/spellCheck="false"/g)).toHaveLength(2);
    expect(html).not.toMatch(/<input[^>]*type="date"[^>]*autoCapitalize/);
  });
});

describe("RegisterForm, required-field convention (NUT-107, UX 4.5 R-1)", () => {
  it("marks each of the 4 inputs aria-required and uses no native required", () => {
    const inputs = [...html.matchAll(/<input[^>]*>/g)].map((match) => match[0]);
    expect(inputs).toHaveLength(4);
    for (const input of inputs) expect(input).toContain('aria-required="true"');
    expect(html.match(/aria-required/g)).toHaveLength(4);
    expect(html).not.toMatch(/\srequired(=|\s|>)/i);
  });

  it("says once, in a plain paragraph directly above the first field, that all fields are required", () => {
    const line = messages.Auth.allFieldsRequired;
    expect(line).toBe("All fields are required.");
    expect(html.split(line)).toHaveLength(2);
    const paragraph = /<p[^>]*>All fields are required\.<\/p>/.exec(html);
    expect(paragraph).not.toBeNull();
    expect(html.indexOf(line)).toBeLessThan(html.indexOf('name="username"'));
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
