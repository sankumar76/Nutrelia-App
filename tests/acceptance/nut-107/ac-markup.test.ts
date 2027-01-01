import { readFileSync, readdirSync } from "node:fs";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useForm } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";
import { AuthTextField } from "@/components/auth/auth-text-field";
import { PasswordField } from "@/components/auth/password-field";
import { Checkbox } from "@/components/ui/checkbox";
import messages from "@/messages/en.json";
import { ROUTES } from "../../../e2e/routes";
import { readText } from "../../support/files";
import {
  CONSENT_LABEL,
  LINE,
  LIVE_ROLES,
  LOGIN_LABELS,
  REGISTER_LABELS,
  firstTag,
  visibleText,
} from "./oracle";

// NUT-107 QA (AC-1, AC-2, AC-3, AC-4 readiness), black box on the rendered markup: the shared
// fields and the two real forms are rendered to static HTML and read with QA's own oracle. Level A
// of docs/07-qa/NUT-107-test-cases.md. Every check has a mutant or a self-test in the same file or
// in the scratch-clone mutation list of the report.

vi.mock("@/actions/auth", () => ({ registerAction: vi.fn(), loginAction: vi.fn() }));
const { RegisterForm } = await import("@/components/auth/register-form");
const { LoginForm } = await import("@/components/auth/login-form");

interface Values {
  readonly field: string;
}

type Required = boolean | undefined;

function Text(props: { type: "text" | "email" | "date"; required: Required }): ReactElement {
  const { control } = useForm<Values>({ defaultValues: { field: "" } });
  return createElement(AuthTextField<Values>, {
    control,
    name: "field",
    label: "Label",
    type: props.type,
    autoComplete: "username",
    announceError: true,
    ...(props.required === undefined ? {} : { required: props.required }),
  });
}

function Password(props: { required: Required; lockedBy?: string }): ReactElement {
  const { control } = useForm<Values>({ defaultValues: { field: "" } });
  return createElement(PasswordField<Values>, {
    control,
    name: "field",
    label: "Password",
    showLabel: "Show password",
    autoComplete: "current-password",
    announceError: true,
    ...(props.required === undefined ? {} : { required: props.required }),
    ...(props.lockedBy === undefined ? {} : { lockedBy: props.lockedBy }),
  });
}

const render = (element: ReactElement): string => renderToStaticMarkup(element);
const COMBINATIONS: readonly Required[] = [undefined, true, false];

describe("AC1-01..04 AuthTextField and PasswordField: aria-required, never native required", () => {
  it.each(["text", "email", "date"] as const)("%s input: default and true mark it", (type) => {
    for (const required of [undefined, true] as const) {
      const input = firstTag(render(createElement(Text, { type, required })), "input");
      expect(input, `${type} ${String(required)}`).toContain('aria-required="true"');
    }
  });

  it.each(["text", "email", "date"] as const)(
    "%s input: required={false} leaves no aria-required at all (not aria-required=false)",
    (type) => {
      const html = render(createElement(Text, { type, required: false }));
      expect(html).not.toContain("aria-required");
    },
  );

  it("password input: default and true mark it; false leaves none", () => {
    expect(firstTag(render(createElement(Password, { required: undefined })), "input")).toContain(
      'aria-required="true"',
    );
    expect(firstTag(render(createElement(Password, { required: true })), "input")).toContain(
      'aria-required="true"',
    );
    expect(render(createElement(Password, { required: false }))).not.toContain("aria-required");
  });

  it("no combination renders the native required attribute on any element", () => {
    for (const required of COMBINATIONS) {
      for (const type of ["text", "email", "date"] as const) {
        expect(render(createElement(Text, { type, required }))).not.toMatch(/\srequired[\s=>]/);
      }
      expect(render(createElement(Password, { required }))).not.toMatch(/\srequired[\s=>]/);
    }
  });

  it("the attribute is on the input only: exactly one element carries it in each field", () => {
    for (const required of [undefined, true] as const) {
      expect(
        render(createElement(Text, { type: "text", required })).match(/aria-required/g),
      ).toHaveLength(1);
      expect(render(createElement(Password, { required })).match(/aria-required/g)).toHaveLength(1);
    }
  });
});

describe("AC2-01 the show/hide button does not carry aria-required or required", () => {
  it.each(COMBINATIONS)("required=%s", (required) => {
    const button = firstTag(render(createElement(Password, { required })), "button");
    expect(button).toContain('aria-label="Show password"');
    expect(button).not.toContain("aria-required");
    expect(button).not.toMatch(/\srequired[\s=>]/);
  });

  it("the locked state keeps aria-required on the disabled input, none on the disabled button (R-9)", () => {
    const html = render(createElement(Password, { required: undefined, lockedBy: "lock-alert" }));
    const input = firstTag(html, "input");
    expect(input).toContain('aria-required="true"');
    expect(input).toMatch(/disabled/);
    expect(firstTag(html, "button")).not.toContain("aria-required");
  });
});

const registerLabels = (() => {
  const t = messages.Auth.register;
  return {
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
    consent: messages.Legal.consent,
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
      consentUnticked: t.errors.consentUnticked,
    },
    underAge: t.errors.underAge,
    validation: t.errors.validation,
    rateLimited: t.errors.rateLimited,
    conflict: t.errors.conflict,
    internal: t.errors.internal,
  };
})();

const loginLabels = (() => {
  const t = messages.Auth.login;
  return {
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
})();

const FORMS = [
  {
    name: "Register",
    html: render(
      createElement(RegisterForm, { labels: registerLabels, onRegistered: () => undefined }),
    ),
    labels: [...REGISTER_LABELS, CONSENT_LABEL],
  },
  {
    name: "Log in",
    html: render(createElement(LoginForm, { labels: loginLabels })),
    labels: [...LOGIN_LABELS],
  },
];

describe.each(FORMS)("$name form, first render", ({ html, labels }) => {
  it("AC1-04 keeps noValidate and uses no native required", () => {
    expect(firstTag(html, "form")).toContain("noValidate");
    expect(html).not.toMatch(/\srequired[\s=>]/);
  });

  it("AC1-05 exactly one aria-required per required input and none anywhere else", () => {
    const marked = [...html.matchAll(/<[a-z]+\b[^>]*aria-required[^>]*>/g)].map(
      (match) => match[0],
    );
    expect(marked).toHaveLength(labels.length);
    for (const tag of marked) {
      // An input, or the consent tick box (a `role="checkbox"` button, NUT-119).
      expect(/^<input\b|^<button\b[^>]*role="checkbox"/.test(tag), tag).toBe(true);
      expect(tag).toContain('aria-required="true"');
    }
  });

  it("AC3-08 one plain <p> with the exact line, before the first field, outside any summary", () => {
    const lines = [...html.matchAll(/<p\b[^>]*>All fields are required\.<\/p>/g)];
    expect(lines).toHaveLength(1);
    expect(html.split(LINE)).toHaveLength(2);
    const at = html.indexOf(LINE);
    const firstField = html.indexOf('data-slot="field"');
    expect(firstField).toBeGreaterThan(at);
    // Nothing focusable or labelled sits between the line and the first field.
    expect(html.slice(at, firstField)).not.toMatch(/<(input|button|a|label|select|textarea)\b/);
    expect(html.indexOf("<input")).toBeGreaterThan(at);
    // The static first render shows no summary; when it does it is the first child (e2e).
    expect(html).not.toContain('role="alert"');
  });

  it("AC3-03 the line has no role, aria-*, tabindex or id, and no live ancestor", () => {
    const line = /<p\b[^>]*>All fields are required\.<\/p>/.exec(html)?.[0] ?? "";
    expect(line).not.toMatch(/\b(role|aria-[a-z]+|tabindex|id|href)=/i);
    const before = html.slice(0, html.indexOf(LINE));
    for (const role of LIVE_ROLES) expect(before).not.toContain(`role="${role}"`);
    expect(before).not.toMatch(/aria-live="(polite|assertive)"/);
    expect(before).not.toMatch(
      /<(label|legend|button|a)\b[^>]*>(?:(?!<\/(label|legend|button|a)>).)*$/s,
    );
  });

  it("AC3-04 normal text colour (no muted or destructive class) and no asterisk anywhere", () => {
    const line = /<p\b[^>]*>All fields are required\.<\/p>/.exec(html)?.[0] ?? "";
    expect(line).not.toMatch(/muted|text-2|destructive|text-secondary|opacity|sr-only|hidden/);
    expect(visibleText(html)).not.toContain("*");
    expect(html).not.toMatch(/<(abbr|sup)\b/);
    for (const label of labels) expect(html).toContain(`>${label}</label>`);
  });
});

describe("AC3-07 the text is in en.json and nowhere else in src", () => {
  it("has one key with the exact value", () => {
    expect(messages.Auth.allFieldsRequired).toBe(LINE);
    expect(JSON.stringify(messages).split(LINE)).toHaveLength(2);
  });

  it("is not typed into any non-test source file", () => {
    const hits = readSources().filter(
      ({ path, text }) =>
        !/\.test\.tsx?$/.test(path) && stripComments(text).includes("All fields are required"),
    );
    expect(hits.map(({ path }) => path)).toEqual(["src/messages/en.json"]);
  });

  it("both pages read it through the translation function", () => {
    for (const page of ["src/app/(auth)/register/page.tsx", "src/app/(auth)/login/page.tsx"]) {
      expect(readText(page)).toMatch(/allRequired:\s*\w+\("allFieldsRequired"\)/);
    }
  });
});

describe("AC4-04 a later required checkbox can carry aria-required (readiness)", () => {
  it("the shared Checkbox puts aria-required on the role=checkbox element", () => {
    const html = render(createElement(Checkbox, { "aria-required": true }));
    const button = firstTag(html, "button");
    expect(button).toContain('role="checkbox"');
    expect(button).toContain('aria-required="true"');
  });
});

describe("AC6 the R-1 waiver is gone and the rows are not weakened", () => {
  const WAIVER = /\bR1_\w*|test\.(fail|fixme)\s*\(|KNOWN GAP|test\.skip\(\s*(true|false)/i;

  it("AC6-02 the R-1 spec, the registry and the helper carry no waiver of any kind", () => {
    for (const file of ["e2e/routes.ts", "e2e/required-fields.spec.ts", "e2e/support/forms.ts"]) {
      expect(readText(file), file).not.toMatch(WAIVER);
    }
    const skips = readText("e2e/required-fields.spec.ts").match(/\.skip\(/g) ?? [];
    expect(skips).toHaveLength(1);
  });

  // The four expected-failure waivers that exist for ruled, deferred product defects (DEF-016,
  // DEF-005, DEF-012, DEF-011). None is an R-1 waiver, and none may be added (D-035).
  const KNOWN_DEFECT_WAIVERS = [
    "nut-13-qa-gate.spec.ts",
    "nut-14-qa-toast.spec.ts",
    "nut-15-qa-no-sideways-scroll.spec.ts",
    "nut-15-qa-routes.spec.ts",
  ];

  it("AC6-02 no new test.fail anywhere in e2e: only the four ruled defect waivers remain", () => {
    const files = readdirSync("e2e", { recursive: true, encoding: "utf8" })
      .map((name) => name.replaceAll("\\", "/"))
      .filter((name) => name.endsWith(".ts"));
    const withFail = files.filter((name) => /test\.fail\s*\(/.test(readText(`e2e/${name}`)));
    expect(withFail).toEqual(KNOWN_DEFECT_WAIVERS);
    expect(withFail).not.toContain("required-fields.spec.ts");
  });

  it("AC6-05 both rows still list their inputs by name and say every field is required", () => {
    const register = ROUTES.find((row) => row.path === "/register");
    const login = ROUTES.find((row) => row.path === "/login");
    expect(register?.requiredFields).toEqual([...REGISTER_LABELS, CONSENT_LABEL]);
    expect(login?.requiredFields).toEqual([...LOGIN_LABELS]);
    expect(register?.allFieldsRequired).toBe(true);
    expect(login?.allFieldsRequired).toBe(true);
  });

  it("the self-test: the waiver pattern bites on each historic form", () => {
    expect("export const R1_ARIA_GAP_PATHS = new Set()").toMatch(WAIVER);
    expect("test.fail(set.has(p), 'gap')").toMatch(WAIVER);
    expect("test.fixme(true)").toMatch(WAIVER);
    expect("// KNOWN GAP").toMatch(WAIVER);
    expect("test.skip(false, 'x')").toMatch(WAIVER);
  });
});

function readSources(): { path: string; text: string }[] {
  return readdirSync("src", { recursive: true, encoding: "utf8" })
    .map((name) => `src/${name.replaceAll("\\", "/")}`)
    .filter((path) => /\.(tsx?|json)$/.test(path))
    .map((path) => ({ path, text: readFileSync(path, "utf8") }));
}

/** Source text without block and line comments, so a doc comment may quote the sentence. */
function stripComments(text: string): string {
  return text.replaceAll(/\/\*[\s\S]*?\*\//g, "").replaceAll(/^\s*\/\/.*$/gm, "");
}
