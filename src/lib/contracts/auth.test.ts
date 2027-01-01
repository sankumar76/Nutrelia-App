import { describe, expect, it } from "vitest";
import { zodFieldErrors } from "./field-errors";
import { registerSchema } from "./auth";

const valid = {
  username: "Sana_01",
  email: "sana@example.test",
  dateOfBirth: "1990-01-01",
  password: "Tr1cky-pass",
  privacyConsent: true,
};

function errorsOf(input: unknown) {
  const parsed = registerSchema.safeParse(input);
  if (parsed.success) throw new Error("expected the input to be refused");
  return zodFieldErrors(parsed.error);
}

describe("registerSchema: User ID (AC-1, AC-7; boundaries 2/3/20/21)", () => {
  it.each(["abc", "A_c", "a".repeat(20), "User_123", "___", "123"])("accepts %j", (username) => {
    expect(registerSchema.safeParse({ ...valid, username }).success).toBe(true);
  });

  it.each([
    ["too short (2)", "ab"],
    ["too long (21)", "a".repeat(21)],
    ["empty", ""],
    ["a space", "ab c"],
    ["a trailing space", "abc "],
    ["a dot", "a.bc"],
    ["a hyphen", "a-bc"],
    ["an at sign", "a@bc"],
    ["an accented letter", "abcé"],
    ["a fullwidth letter", "ａbc"],
    ["an emoji", "abc\u{1F600}"],
    ["a newline", "abc\n"],
    ["a NUL", "abc\u0000"],
    ["a right-to-left override", "abc\u202e"],
    ["SQL metacharacters", "' OR 1=1 --"],
    ["markup", "<script>"],
  ])("refuses a User ID that is %s with the User ID message", (_name, username) => {
    expect(errorsOf({ ...valid, username })).toEqual({ username: ["usernameInvalid"] });
  });

  it("refuses a missing or non-string User ID with the same message", () => {
    expect(errorsOf({ ...valid, username: undefined })).toEqual({ username: ["usernameInvalid"] });
    expect(errorsOf({ ...valid, username: 42 })).toEqual({ username: ["usernameInvalid"] });
    expect(errorsOf({ ...valid, username: null })).toEqual({ username: ["usernameInvalid"] });
  });
});

describe("registerSchema: email", () => {
  it("accepts an ordinary address and the 254-character limit", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
    const local = "a".repeat(64);
    const domain = `${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(55)}.test`;
    const address = `${local}@${domain}`;
    expect(address.length).toBeLessThanOrEqual(254);
    expect(registerSchema.safeParse({ ...valid, email: address }).success).toBe(true);
  });

  it.each([
    ["empty", ""],
    ["no at sign", "sana.example.test"],
    ["no domain dot", "a@b"],
    ["two at signs", "a@@b.test"],
    ["an empty label", "a@b..test"],
    ["a space", "a b@c.test"],
    ["a CRLF header injection", "a@b.test\r\nBcc: x@y.test"],
    [
      "255 characters",
      `${"a".repeat(64)}@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(63)}.test`,
    ],
    ["65 characters before the at sign", `${"a".repeat(65)}@example.test`],
    ["markup", "<a@b.test>"],
  ])("refuses an email that is %s with the email message", (_name, email) => {
    expect(errorsOf({ ...valid, email })).toEqual({ email: ["emailInvalid"] });
  });
});

describe("registerSchema: password (AC-2, AC-7; boundaries 7/8 and 128/129)", () => {
  it.each([
    ["8 characters, a letter and a number", "abcdefg1"],
    ["128 characters", `${"a".repeat(127)}1`],
    ["a unicode letter", "éééééé12"],
    ["spaces inside", "pass word 1"],
    ["only symbols besides one letter and one digit", "a1!!!!!!"],
  ])("accepts %s", (_name, password) => {
    expect(registerSchema.safeParse({ ...valid, password }).success).toBe(true);
  });

  it.each([
    ["empty", ""],
    ["7 characters", "abcdef1"],
    ["no number", "abcdefghij"],
    ["no letter", "12345678"],
    ["only symbols", "!!!!!!!!"],
    ["8 spaces", "        "],
  ])("refuses a password that is %s with the rules message", (_name, password) => {
    expect(errorsOf({ ...valid, password })).toEqual({ password: ["passwordRules"] });
  });

  it("answers a password of 129 characters with the length message first", () => {
    const errors = errorsOf({ ...valid, password: `${"a".repeat(128)}1` });
    expect(errors["password"]?.[0]).toBe("passwordTooLong");
  });

  it("does not trim: a password of spaces and one letter and digit counts its spaces", () => {
    expect(registerSchema.safeParse({ ...valid, password: "  a1    " }).success).toBe(true);
  });

  it("reports every field at once so the form can show them together (AC-7)", () => {
    const empty = {
      username: "",
      email: "",
      dateOfBirth: "",
      password: "",
      privacyConsent: false,
    };
    expect(errorsOf(empty)).toEqual({
      username: ["usernameInvalid"],
      email: ["emailInvalid"],
      dateOfBirth: ["dateOfBirthInvalid"],
      password: ["passwordRules"],
      privacyConsent: ["consentUnticked"],
    });
  });
});

describe("registerSchema: unknown keys and shape (AC-7)", () => {
  it("drops privileged and unknown keys instead of passing them on", () => {
    const parsed = registerSchema.parse({
      ...valid,
      role: "ADMIN",
      emailVerified: true,
      status: "DEACTIVATED",
      consentVersion: "1",
    });
    expect(parsed).toEqual(valid);
    expect(Object.keys(parsed).sort()).toEqual([
      "dateOfBirth",
      "email",
      "password",
      "privacyConsent",
      "username",
    ]);
  });

  it("refuses input that is not an object, with no field errors to show", () => {
    for (const input of [null, undefined, 42, "text", []]) {
      const parsed = registerSchema.safeParse(input);
      expect(parsed.success).toBe(false);
      if (!parsed.success) expect(zodFieldErrors(parsed.error)).toEqual({});
    }
  });
});

describe("registerSchema: privacy consent (NUT-119 AC-4)", () => {
  it.each([false, "true", "on", 1, null, undefined, {}, []])(
    "refuses %j with the consent message key: only the value true agrees",
    (privacyConsent) => {
      expect(errorsOf({ ...valid, privacyConsent })).toEqual({
        privacyConsent: ["consentUnticked"],
      });
    },
  );

  it("refuses a missing consent", () => {
    const withoutConsent = Object.fromEntries(
      Object.entries(valid).filter(([key]) => key !== "privacyConsent"),
    );
    expect(errorsOf(withoutConsent)).toEqual({ privacyConsent: ["consentUnticked"] });
  });
});

describe("registerSchema: date of birth (NUT-19 AC-4)", () => {
  it.each(["1900-01-01", "1990-06-15", "2000-02-29", "2999-01-01"])(
    "accepts the real date %s (no clock in the browser: the server decides about the future and age)",
    (dateOfBirth) => {
      expect(registerSchema.safeParse({ ...valid, dateOfBirth }).success).toBe(true);
    },
  );

  it.each([
    "",
    " ",
    "2008-1-5",
    "05/01/2008",
    "20080105",
    "2009-02-29",
    "1899-12-31",
    "0000-01-01",
  ])("refuses %j with the date-of-birth message key", (dateOfBirth) => {
    expect(errorsOf({ ...valid, dateOfBirth })).toEqual({ dateOfBirth: ["dateOfBirthInvalid"] });
  });

  it.each([undefined, null, 19900101, true, [], {}])("refuses the non-text %j", (dateOfBirth) => {
    expect(errorsOf({ ...valid, dateOfBirth })).toEqual({ dateOfBirth: ["dateOfBirthInvalid"] });
  });

  it("refuses a missing date of birth", () => {
    const withoutDate = Object.fromEntries(
      Object.entries(valid).filter(([key]) => key !== "dateOfBirth"),
    );
    expect(errorsOf(withoutDate)).toEqual({ dateOfBirth: ["dateOfBirthInvalid"] });
  });
});
