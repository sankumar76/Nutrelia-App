import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import messages from "../../../src/messages/en.json" with { type: "json" };
import { registerSchema } from "../../../src/lib/contracts/auth";
import { measurePasswordStrength } from "../../../src/lib/password-strength";
import { isCommonPassword, readCommonPasswords } from "../../../src/server/auth/common-passwords";
import { buildAuthOrigins } from "../../../src/server/auth/origins";
import { ROOT } from "../../support/files";
import { ACCEPTED_PASSWORDS, MESSAGES, REFUSED_PASSWORDS, made } from "./oracle";

// NUT-17 QA: AC-2, AC-3, AC-4, AC-7 (pure parts) and AC-9 (origin builder). QA's expectations are
// typed in oracle.ts; the product's `en.json` is compared with them by value.

const errors = messages.Auth.register.errors;
const LIST = resolve(ROOT, "data/auth/common-passwords.txt");

describe("the product's copy equals the Jira and UX text (AC-2, AC-3, AC-5, AC-6, UX 0.9 4.4)", () => {
  it.each(Object.entries(MESSAGES))("%s", (key, text) => {
    expect(Reflect.get(errors, key)).toBe(text);
  });
});

/** The message key of the first issue on one field, or undefined when the field is accepted. */
function firstKey(input: unknown, field: string): string | undefined {
  const result = registerSchema.safeParse(input);
  if (result.success) return undefined;
  return result.error.issues.find((issue) => issue.path[0] === field)?.message;
}

const valid = () => ({ ...made(), password: "abcd1234xyz" });

describe("AC2-01 password rule table (boundary and equivalence)", () => {
  it.each(REFUSED_PASSWORDS)("refuses %s", (_name, password) => {
    expect(firstKey({ ...valid(), password }, "password")).toBe("passwordRules");
  });

  it.each(ACCEPTED_PASSWORDS)("accepts %s", (_name, password) => {
    expect(firstKey({ ...valid(), password }, "password")).toBeUndefined();
  });

  it("refuses 129 characters with the length message, and 100 KB without a hang", () => {
    expect(firstKey({ ...valid(), password: `a1${"x".repeat(127)}` }, "password")).toBe(
      "passwordTooLong",
    );
    const started = performance.now();
    expect(firstKey({ ...valid(), password: `a1${"x".repeat(100_000)}` }, "password")).toBe(
      "passwordTooLong",
    );
    expect(performance.now() - started).toBeLessThan(500);
  });

  it("a NUL character is a validation result, not a throw", () => {
    expect(() =>
      registerSchema.safeParse({ ...valid(), password: "abc123\u0000xyz" }),
    ).not.toThrow();
  });
});

describe("AC7-01 User ID and email boundaries are checked by the schema the server uses", () => {
  const username = (value: string) => firstKey({ ...valid(), username: value }, "username");

  it.each([
    ["2 characters", "ab"],
    ["21 characters", "a".repeat(21)],
    ["a space", "ab cd"],
    ["a hyphen", "ab-cd"],
    ["a dot", "ab.cd"],
    ["an at sign", "ab@cd"],
    ["an accented letter", "abcdé"],
    ["a fullwidth letter", "ａbcd"],
    ["an emoji", "abc\u{1F600}"],
    ["a NUL", "abc\u0000"],
    ["a newline", "abc\n"],
    ["a trailing space", "abcd "],
    ["a right-to-left override", "abc‮"],
    ["SQL", "' OR 1=1 --"],
    ["a script tag", "<script>"],
    ["empty", ""],
  ])("refuses a User ID with %s", (_name, value) => {
    expect(username(value)).toBe("usernameInvalid");
  });

  it.each([
    ["3 characters", "abc"],
    ["20 characters", "a".repeat(20)],
    ["mixed case with an underscore", "Qa_AbC123x"],
    ["only digits", "123"],
    ["only underscores", "___"],
  ])("accepts a User ID of %s", (_name, value) => {
    expect(username(value)).toBeUndefined();
  });

  const email = (value: string) => firstKey({ ...valid(), email: value }, "email");

  it.each([
    ["no at sign", "abc"],
    ["double at", "a@@b.c"],
    ["a@b (no dot)", "a@b"],
    ["consecutive dots in the domain", "a@b..c"],
    ["a space in the local part", "a b@c.d"],
    ["CRLF injection", "a@b.c\r\nBcc:x@y.z"],
    [
      "255 characters",
      `${"a".repeat(64)}@${"b".repeat(60)}.${"c".repeat(60)}.${"d".repeat(60)}.${"e".repeat(63)}`,
    ],
    ["65-character local part", `${"a".repeat(65)}@example.test`],
    ["empty", ""],
  ])("refuses an email with %s", (_name, value) => {
    expect(email(value)).toBe("emailInvalid");
  });

  it("accepts a 64-character local part and a normal address", () => {
    expect(email(`${"a".repeat(64)}@example.test`)).toBeUndefined();
    expect(email("name@example.test")).toBeUndefined();
  });

  it.each([
    ["missing fields", {}],
    ["null", null],
    ["a number", 7],
    ["an array", []],
    ["numbers in place of strings", { username: 1, email: 2, password: 3 }],
    ["objects in place of strings", { username: {}, email: {}, password: {} }],
  ])("returns a failed parse (never a throw) for %s", (_name, input) => {
    expect(registerSchema.safeParse(input).success).toBe(false);
  });

  it("drops unknown keys so a privileged field can never be forwarded (AC7-02)", () => {
    const input = {
      ...valid(),
      role: "ADMIN",
      emailVerified: true,
      status: "DELETION_SCHEDULED",
      id: "x",
      consent_version: "v9",
    };
    const result = registerSchema.safeParse(input);
    expect(result.success).toBe(true);
    expect(Object.keys(result.success ? result.data : {}).sort()).toEqual([
      "dateOfBirth",
      "email",
      "password",
      "username",
    ]);
  });

  it("does not pollute Object.prototype through __proto__ or constructor keys", () => {
    const hostile: unknown = JSON.parse(
      `{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}},"username":"abc","email":"a@example.test","password":"abcd1234xyz"}`,
    );
    registerSchema.safeParse(hostile);
    expect(Reflect.get(Object.prototype, "polluted")).toBeUndefined();
  });

  it("every message key the schema can emit is a text in en.json and no raw Zod text appears (AC7-03)", () => {
    const hostile = [
      {},
      null,
      { username: 1, email: 2, password: 3 },
      { username: "a", email: "b", password: "c" },
      { username: "a".repeat(30), email: "a@b", password: "x".repeat(200) },
    ];
    for (const input of hostile) {
      const result = registerSchema.safeParse(input);
      if (result.success) continue;
      // An issue with no field (the input was not an object) is dropped by zodFieldErrors, so its raw
      // Zod text never reaches the caller; every field issue must be one of our keys.
      for (const issue of result.error.issues.filter(
        (entry) => typeof entry.path[0] === "string",
      )) {
        expect(Reflect.get(errors, issue.message), `key ${issue.message}`).toBeTypeOf("string");
        expect(issue.message).not.toMatch(/Too small|Invalid input|expected string|Required/i);
      }
    }
  });
});

describe("AC3-01 / AC3-02 the common-password list and its licence record", () => {
  const raw = readFileSync(LIST);
  const text = raw.toString("utf8");
  const lines = text.split("\n");

  it("is UTF-8 without a BOM, LF endings, no blank or duplicate lines, under 1 MiB", () => {
    expect(raw.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf]))).toBe(false);
    expect(text).not.toContain("\r");
    const entries = text.endsWith("\n") ? lines.slice(0, -1) : lines;
    expect(entries.every((line) => line !== "" && line === line.trim())).toBe(true);
    expect(new Set(entries).size).toBe(entries.length);
    expect(raw.length).toBeLessThan(1024 * 1024);
  });

  it("has at least 1,000 entries, none shaped like user:password or an email address", () => {
    const entries = lines.filter((line) => line !== "");
    expect(entries.length).toBeGreaterThanOrEqual(1000);
    expect(entries.some((line) => /@/.test(line) || /^[^:\s]+:[^:\s]+$/.test(line))).toBe(false);
  });

  it("holds entries that pass the base rules, otherwise the list check would be vacuous", () => {
    const passing = lines.filter(
      (line) => line.length >= 8 && /\p{L}/u.test(line) && /\p{Nd}/u.test(line),
    );
    expect(passing.length).toBeGreaterThan(100);
  });

  it("records source, URL, permissive licence, retrieval date, version, count and the notice", () => {
    const readme = readFileSync(resolve(ROOT, "data/auth/README.md"), "utf8");
    expect(readme).toMatch(/https:\/\/github\.com\//);
    expect(readme).toMatch(/\b(MIT|Apache-2\.0|BSD-[23]-Clause|ISC|CC0-1\.0|Unlicense|0BSD)\b/);
    expect(readme).not.toMatch(/\b(GPL|AGPL|LGPL|CC-BY-NC|rockyou|unknown)\b/i);
    expect(readme).toMatch(/20\d\d-\d\d-\d\d/);
    expect(readme).toMatch(/\b[0-9a-f]{40}\b/);
    const count = Number(/([\d,]+) entries/.exec(readme)?.[1]?.replaceAll(",", ""));
    expect(count).toBe(lines.filter((line) => line !== "").length);
    expect(readme).toMatch(/Copyright \(c\) \d{4} \S/);
  });
});

describe("AC3-03 the list is enforced whole, case-insensitively, on the server function", () => {
  const entries = text()
    .split("\n")
    .filter((line) => line !== "");
  function text(): string {
    return readFileSync(LIST, "utf8");
  }
  const rulePassing = entries.filter(
    (line) => line.length >= 8 && /\p{L}/u.test(line) && /\p{Nd}/u.test(line),
  );

  it("refuses the first, a middle and the last entry, in three cases", async () => {
    const picks = [
      entries[0],
      entries[Math.floor(entries.length / 2)],
      entries[entries.length - 1],
      rulePassing[0],
      rulePassing[Math.floor(rulePassing.length / 2)],
      rulePassing[rulePassing.length - 1],
    ];
    for (const entry of picks) {
      expect(entry).toBeDefined();
      for (const form of [entry ?? "", (entry ?? "").toUpperCase(), capitalise(entry ?? "")]) {
        expect(await isCommonPassword(form), form).toBe(true);
      }
    }
  });

  it("every entry of the file is found (no truncation or off-by-one read)", async () => {
    const missed: string[] = [];
    for (const entry of entries) if (!(await isCommonPassword(entry))) missed.push(entry);
    expect(missed).toEqual([]);
  });

  it("compares the whole password: a prefix, a suffix and a leading space are not the entry", async () => {
    expect(await isCommonPassword("password")).toBe(true);
    expect(await isCommonPassword(" password")).toBe(false);
    expect(await isCommonPassword("xpassword")).toBe(false);
    expect(await isCommonPassword("passwordx")).toBe(false);
  });

  it("an unlisted generated password passes", async () => {
    expect(await isCommonPassword(made().password)).toBe(false);
  });

  it("AC3-07: 1,000 lookups cost under 50 ms once the list is loaded", async () => {
    await isCommonPassword("warm-up");
    const started = performance.now();
    for (let index = 0; index < 1000; index += 1)
      await isCommonPassword(`candidate-${String(index)}`);
    expect(performance.now() - started).toBeLessThan(50);
  });

  it("AC3-08: an unreadable file rejects (the caller refuses to register: fail closed)", async () => {
    await expect(
      readCommonPasswords(resolve(ROOT, "data/auth/does-not-exist.txt")),
    ).rejects.toThrow();
  });
});

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

describe("AC4-01 the strength function (property oracle)", () => {
  const level = (password: string) => measurePasswordStrength(password).level;
  const order = ["empty", "weak", "fair", "good", "strong"];
  const rank = (password: string) => order.indexOf(level(password));

  it("is empty for no input and reaches all four labels", () => {
    expect(level("")).toBe("empty");
    const seen = new Set(
      [
        "a",
        "abcd1234",
        "kQ7zkQ7zkQ7z",
        "Zk7q-Wm3xVb9",
        "Horse-battery-staple-9",
        "Zq9!kL2#mP4$nR6&tV8*",
      ].map(level),
    );
    for (const label of ["weak", "fair", "good", "strong"] as const)
      expect(seen.has(label), label).toBe(true);
  });

  it("score and level agree and stay within 0 to 4", () => {
    for (const sample of ["", "a", "abcd1234", "Horse-battery-staple-9"]) {
      const { score, level: name } = measurePasswordStrength(sample);
      expect(score).toBe(order.indexOf(name));
    }
  });

  it("adding characters of the same class never lowers the level", () => {
    let previous = 0;
    let sample = "";
    // Lower-case letters only, no run of consecutive letters and no heavy repetition.
    const pool = "kqzmxwvbnjrtyplhcgsdfa";
    for (let index = 0; index < pool.length; index += 1) {
      sample += pool.charAt(index);
      const current = rank(sample);
      expect(current, sample).toBeGreaterThanOrEqual(previous);
      previous = current;
    }
  });

  it("repeated or sequential patterns stay at Fair or lower", () => {
    for (const weak of ["aaaaaaaa1", "12345678a", "qwerty123", "abc12345", "11111111a"]) {
      expect(rank(weak), weak).toBeLessThanOrEqual(order.indexOf("fair"));
    }
  });

  it("a 20-character mixed passphrase reaches Good or Strong", () => {
    expect(rank("Correct-Horse-9-Staple")).toBeGreaterThanOrEqual(order.indexOf("good"));
  });

  it("nothing the rules refuse for length is praised", () => {
    for (const short of ["a1", "Ab1!", "Zq9!kL2"]) expect(level(short)).toBe("weak");
  });

  it("scores 100,000 characters in well under a second (linear, no backtracking) (no catastrophic backtracking)", () => {
    const started = performance.now();
    measurePasswordStrength("aB3$".repeat(25_000));
    expect(performance.now() - started).toBeLessThan(500);
  });

  it("AC3-09 observation: the meter never says Strong for the most common entries", () => {
    const entries = readFileSync(LIST, "utf8").split("\n").filter(Boolean).slice(0, 20);
    const strong = entries.filter((entry) => level(entry) === "strong");
    expect(strong).toEqual([]);
  });
});

describe("AC9-06 trusted origins come from Vercel host names, never a wildcard", () => {
  const hosts = {
    vercelUrl: "nutrelia-abc123.vercel.app",
    vercelBranchUrl: "nutrelia-git-feat-x.vercel.app",
    vercelProjectProductionUrl: "nutrelia.example.test",
  };

  // Changed by DEF-050 (ADR-002 amendment 2027-01-01): no v1.0 environment reads the Production alias.
  it("builds https origins from the branch and deployment variables, never the Production one", () => {
    const origins = buildAuthOrigins({ appEnv: "preview", ...hosts });
    expect(origins.trustedOrigins).toEqual([
      "https://nutrelia-git-feat-x.vercel.app",
      "https://nutrelia-abc123.vercel.app",
    ]);
    expect(origins.secureCookies).toBe(true);
    expect(origins.baseURL).toBe("https://nutrelia-git-feat-x.vercel.app");
    expect(JSON.stringify(origins)).not.toContain(hosts.vercelProjectProductionUrl);
  });

  it("drops empty, missing, duplicate and malformed values and never emits a wildcard", () => {
    const origins = buildAuthOrigins({
      appEnv: "preview",
      vercelUrl: "a.vercel.app",
      vercelBranchUrl: "a.vercel.app",
    });
    expect(origins.trustedOrigins).toEqual(["https://a.vercel.app"]);
    // The empty value sits on a variable that is read (NUT-264 review, QLT-02).
    const emptyBranch = buildAuthOrigins({
      appEnv: "preview",
      vercelUrl: "a.vercel.app",
      vercelBranchUrl: "",
    });
    expect(emptyBranch.trustedOrigins).toEqual(["https://a.vercel.app"]);
    for (const bad of [
      "https://x.vercel.app",
      "x.vercel.app/path",
      "x y",
      "a.vercel.app,b.vercel.app",
      "*",
      "*.vercel.app",
    ]) {
      const result = buildAuthOrigins({ appEnv: "preview", vercelUrl: bad });
      expect(result.trustedOrigins, bad).toEqual([]);
    }
    const joined = JSON.stringify(buildAuthOrigins({ appEnv: "preview", ...hosts }));
    expect(joined).not.toContain("*");
  });

  it("localhost origins exist for local and ci only, never on a preview; an empty preview list is empty", () => {
    for (const appEnv of ["local", "ci"] as const) {
      expect(
        buildAuthOrigins({ appEnv }).trustedOrigins.some((o) => o.startsWith("http://localhost")),
      ).toBe(true);
    }
    expect(buildAuthOrigins({ appEnv: "preview", ...hosts }).trustedOrigins.join()).not.toContain(
      "localhost",
    );
    expect(buildAuthOrigins({ appEnv: "preview" }).trustedOrigins).toEqual([]);
    expect(buildAuthOrigins({ appEnv: "local" }).secureCookies).toBe(false);
  });
});
