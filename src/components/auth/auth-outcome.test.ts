import { describe, expect, it } from "vitest";
import { REGISTER_FIELDS } from "@/lib/contracts/auth-fields";
import { LOGIN_FIELDS } from "@/lib/contracts/login-fields";
import { fail, ok } from "@/lib/result";
import {
  focusTargetFor,
  isNavigationError,
  isSummaryVisible,
  outcomeOf,
  settle,
  type Settled,
} from "./auth-outcome";

// The register and log-in forms' reading of the action's answer (register AC-1, AC-2, AC-5, AC-6;
// log-in AC-1, AC-3, AC-4; UX 4.4). The redirect case is QLT-01: a successful sign-up or log-in
// makes Next reject the action's promise with a navigation error, and that must not look like a
// failure.

const UNDER_AGE =
  "Nutrelia is for people aged 18 and over, so we cannot create this account. We have not saved any of your details.";

const registerOutcome = (settled: Settled) => outcomeOf(settled, REGISTER_FIELDS);
const loginOutcome = (settled: Settled) =>
  outcomeOf(settled, LOGIN_FIELDS, { credentialsCode: "UNAUTHENTICATED" });

/** What Next throws for `redirect("/diary")`: an error whose digest starts with NEXT_REDIRECT. */
function redirectError(): Error {
  return Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;push;/diary;307;" });
}

describe("isNavigationError (QLT-01)", () => {
  it("is true for the error Next throws when a Server Action redirects", () => {
    expect(isNavigationError(redirectError())).toBe(true);
  });

  it.each([
    ["a network failure", new TypeError("Failed to fetch")],
    ["a plain error", new Error("boom")],
    ["an error with another digest", Object.assign(new Error("x"), { digest: "OTHER;1" })],
    ["a string", "NEXT_REDIRECT"],
    ["undefined", undefined],
  ])("is false for %s", (_name, thrown) => {
    expect(isNavigationError(thrown)).toBe(false);
  });
});

describe("outcomeOf for the register form", () => {
  it("treats a redirect rejection as success in progress, never as a failure (AC-1, QLT-01)", () => {
    expect(registerOutcome({ thrown: redirectError() })).toEqual({ kind: "navigating" });
  });

  it("treats a result that is ok as success in progress", () => {
    expect(registerOutcome({ result: ok(undefined) })).toEqual({ kind: "navigating" });
  });

  it("treats any other throw as a server failure (UX 4.4)", () => {
    expect(registerOutcome({ thrown: new TypeError("Failed to fetch") })).toEqual({
      kind: "internal",
    });
  });

  it("maps field errors to messages in tab order and focuses the first (AC-2, AC-5)", () => {
    const result = fail("VALIDATION", "Check the form.", {
      fieldErrors: {
        password: ["Use at least 8 characters with a letter and a number."],
        username: ["That User ID is taken. Try another."],
        unknown: ["ignored"],
      },
    });
    expect(registerOutcome({ result })).toEqual({
      kind: "fields",
      focus: "username",
      messages: [
        { field: "username", message: "That User ID is taken. Try another." },
        { field: "password", message: "Use at least 8 characters with a letter and a number." },
      ],
    });
  });

  it("uses the first message of a field", () => {
    const result = fail("VALIDATION", "x", { fieldErrors: { email: ["first", "second"] } });
    expect(registerOutcome({ result })).toMatchObject({
      messages: [{ field: "email", message: "first" }],
    });
  });

  it("maps the generic conflict to the conflict summary (AC-6)", () => {
    expect(
      registerOutcome({ result: fail("CONFLICT", "We could not create your account.") }),
    ).toEqual({
      kind: "conflict",
    });
  });

  it.each([
    ["an INTERNAL result", fail("INTERNAL", "Something went wrong.")],
    ["a VALIDATION result without field errors", fail("VALIDATION", "x")],
    [
      "a VALIDATION result with only unknown fields",
      fail("VALIDATION", "x", { fieldErrors: { other: ["y"] } }),
    ],
    ["an unauthenticated result", fail("UNAUTHENTICATED", "x")],
  ])("maps %s to the server-failure summary", (_name, result) => {
    expect(registerOutcome({ result })).toEqual({ kind: "internal" });
  });
});

describe("outcomeOf for the log-in form (AC-1, AC-3, AC-4, UX 4.4)", () => {
  it("treats a redirect rejection and an ok result as success in progress (QLT-01)", () => {
    expect(loginOutcome({ thrown: redirectError() })).toEqual({ kind: "navigating" });
    expect(loginOutcome({ result: ok(undefined) })).toEqual({ kind: "navigating" });
  });

  it("maps the one wrong-credentials refusal to the credentials summary", () => {
    expect(
      loginOutcome({ result: fail("UNAUTHENTICATED", "That ID or password is not right.") }),
    ).toEqual({ kind: "credentials" });
  });

  it("maps the throttle's RATE_LIMITED answer to the locked summary (NUT-97 AC-1, UX 4.7.2)", () => {
    const result = fail("RATE_LIMITED", "Too many tries.", { retryAfter: 900 });
    expect(loginOutcome({ result })).toEqual({ kind: "rateLimited" });
    expect(registerOutcome({ result })).toEqual({ kind: "rateLimited" });
  });

  it("shows a framework or proxy 429 that is not our result as the server-failure text (UX 4.7.2)", () => {
    expect(loginOutcome({ thrown: new Error("429 Too Many Requests") })).toEqual({
      kind: "internal",
    });
  });

  it("maps field errors to the first field in tab order, focus on it (AC-4)", () => {
    const result = fail("VALIDATION", "x", {
      fieldErrors: {
        password: ["Enter your password."],
        identifier: ["Enter your User ID or email."],
      },
    });
    expect(loginOutcome({ result })).toEqual({
      kind: "fields",
      focus: "identifier",
      messages: [
        { field: "identifier", message: "Enter your User ID or email." },
        { field: "password", message: "Enter your password." },
      ],
    });
  });

  it.each([
    ["a network failure", { thrown: new TypeError("Failed to fetch") }],
    ["an INTERNAL result", { result: fail("INTERNAL", "Something went wrong.") }],
    ["a VALIDATION result without field errors", { result: fail("VALIDATION", "x") }],
  ] satisfies [string, Settled][])(
    "maps %s to the server-failure summary (UX 4.4)",
    (_n, settled) => {
      expect(loginOutcome(settled)).toEqual({ kind: "internal" });
    },
  );
});

describe("settle", () => {
  it("keeps the result of a call that resolves", async () => {
    const result = ok(1);
    expect(await settle(Promise.resolve(result))).toEqual({ result });
  });

  it("keeps what a call threw instead of rejecting", async () => {
    const thrown = new Error("offline");
    expect(await settle(Promise.reject(thrown))).toEqual({ thrown });
  });
});

describe("isSummaryVisible", () => {
  it("shows a form-level summary always, a list only when it has items, and nothing for null", () => {
    expect(isSummaryVisible(null, 3)).toBe(false);
    expect(isSummaryVisible("conflict", 0)).toBe(true);
    expect(isSummaryVisible("internal", 0)).toBe(true);
    expect(isSummaryVisible("credentials", 0)).toBe(true);
    expect(isSummaryVisible("rateLimited", 0)).toBe(true);
    expect(isSummaryVisible("fields", 0)).toBe(false);
    expect(isSummaryVisible("fields", 1)).toBe(true);
  });
});

describe("outcomeOf: the 18+ block (NUT-19 AC-2, AC-8; NUT-119 AC-2)", () => {
  it.each([
    ["the block sentence", UNDER_AGE],
    ["the sentence with a trailing space", `${UNDER_AGE} `],
    ["an empty message", ""],
  ])("is the block when the reason is UNDERAGE, with %s", (_name, message) => {
    const result = fail("VALIDATION", message, { reason: "UNDERAGE" });
    expect(registerOutcome({ result })).toEqual({ kind: "underage" });
  });

  it("checks the reason before any field error", () => {
    const result = fail("VALIDATION", UNDER_AGE, {
      reason: "UNDERAGE",
      fieldErrors: { privacyConsent: ["Tick."] },
    });
    expect(registerOutcome({ result })).toEqual({ kind: "underage" });
  });

  it("never reads display text: the block sentence without the reason is a field error", () => {
    const result = fail("VALIDATION", UNDER_AGE, { fieldErrors: { dateOfBirth: [UNDER_AGE] } });
    expect(registerOutcome({ result })).toMatchObject({ kind: "fields", focus: "dateOfBirth" });
  });

  it("gives a reason its code's behaviour when the code is another one", () => {
    const result = fail("INTERNAL", "Oops", { reason: "UNDERAGE" });
    expect(registerOutcome({ result })).toEqual({ kind: "internal" });
  });

  it("is an ordinary field error when the date field carries another sentence (AC-4)", () => {
    const result = fail("VALIDATION", "Check.", {
      fieldErrors: { dateOfBirth: ["Enter a valid date of birth."] },
    });
    expect(registerOutcome({ result })).toEqual({
      kind: "fields",
      focus: "dateOfBirth",
      messages: [{ field: "dateOfBirth", message: "Enter a valid date of birth." }],
    });
  });

  it("lists the date of birth between email and password, and the consent last, in tab order", () => {
    const result = fail("VALIDATION", "Check.", {
      fieldErrors: { privacyConsent: ["c"], password: ["p"], dateOfBirth: ["d"], email: ["e"] },
    });
    expect(registerOutcome({ result })).toMatchObject({
      messages: [
        { field: "email", message: "e" },
        { field: "dateOfBirth", message: "d" },
        { field: "password", message: "p" },
        { field: "privacyConsent", message: "c" },
      ],
    });
  });

  it("focuses the consent box when only the tick is missing (NUT-119 AC-7)", () => {
    const result = fail("VALIDATION", "Check.", { fieldErrors: { privacyConsent: ["c"] } });
    expect(registerOutcome({ result })).toEqual({
      kind: "fields",
      focus: "privacyConsent",
      messages: [{ field: "privacyConsent", message: "c" }],
    });
  });

  it("shows the summary for the block with no list items", () => {
    expect(isSummaryVisible("underage", 0)).toBe(true);
  });
});

describe("focusTargetFor (QLT-02, QLT-11)", () => {
  it.each([
    ["conflict", "summary"],
    ["underage", "summary"],
    ["internal", "submit"],
    ["rateLimited", "submit"],
    ["fields", null],
    ["credentials", null],
    [null, null],
  ] as const)("once submitting has ended, %s moves focus to %s", (summary, target) => {
    expect(focusTargetFor(summary, false)).toBe(target);
  });

  it.each([
    "conflict",
    "underage",
    "internal",
    "rateLimited",
    "fields",
    "credentials",
    null,
  ] as const)(
    "while a request is running, a stale %s summary takes no focus (a retry after a conflict)",
    (summary) => {
      expect(focusTargetFor(summary, true)).toBeNull();
    },
  );
});
