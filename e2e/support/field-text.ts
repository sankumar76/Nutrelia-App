import { expect, type Locator, type Page } from "@playwright/test";
import messages from "../../src/messages/en.json" with { type: "json" };

// Shared by the two NUT-115 field-text specs: the forms under test, the numbers the UX spec gives
// (4.1, 4.6, 7) typed in by hand, not read from the code under test, and the measuring helpers.

export const register = messages.Auth.register;
export const login = messages.Auth.login;
export const gallery = messages.Gallery.inputs;

export interface Form {
  readonly path: string;
  readonly labels: readonly string[];
  readonly submit: string;
  readonly password: { readonly label: string; readonly show: string };
}

export const FORMS: readonly Form[] = [
  {
    path: "/register",
    labels: [
      register.fields.username.label,
      register.fields.email.label,
      register.fields.dateOfBirth.label,
      register.fields.password.label,
    ],
    submit: register.submit,
    password: register.fields.password,
  },
  {
    path: "/login",
    labels: [login.fields.identifier.label, login.fields.password.label],
    submit: login.submit,
    password: login.fields.password,
  },
];

// The expected numbers, typed in from the UX spec (4.1, 4.6, 7), not read from the code under test.
export interface Expectation {
  readonly size: string;
  readonly line: string;
  readonly height: number;
}

export const PHONE: Expectation = { size: "16px", line: "24px", height: 44 };
export const SITE: Expectation = { size: "14px", line: "21px", height: 40 };
export const BREAKPOINT = 768;
export const TALL = 900;
export const WEIGHT = "400";

export interface FieldFacts {
  readonly size: string;
  readonly line: string;
  readonly weight: string;
  readonly height: number;
  readonly clipped: boolean;
}

export async function factsOf(field: Locator): Promise<FieldFacts> {
  return field.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      size: style.fontSize,
      line: style.lineHeight,
      weight: style.fontWeight,
      height: element.getBoundingClientRect().height,
      clipped: element.scrollHeight > element.clientHeight,
    };
  });
}

export function control(page: Page, label: string): Locator {
  return page.getByLabel(label, { exact: true });
}

export async function expectFacts(
  field: Locator,
  expected: Expectation,
  where: string,
  options: { readonly height?: boolean } = {},
): Promise<void> {
  const facts = await factsOf(field);
  expect(facts.size, `font-size ${where}`).toBe(expected.size);
  expect(facts.line, `line-height ${where}`).toBe(expected.line);
  expect(facts.weight, `font-weight ${where}`).toBe(WEIGHT);
  expect(facts.clipped, `clipped ${where}`).toBe(false);
  if (options.height !== false) expect(facts.height, `height ${where}`).toBe(expected.height);
}
