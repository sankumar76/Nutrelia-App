// QA oracle for NUT-98 AC-1 (docs/07-qa/NUT-98-test-cases.md section 1). Written from the AC text,
// the product-owner rulings (Jira 15534) and the architect's "Sink label rule" (architecture section
// 8 C45); it imports nothing from src/, so a wrong predicate cannot make both sides agree.
// It splits and counts labels where the implementation uses patterns, on purpose.

const RESERVED_DOMAINS = ["example.com", "example.net", "example.org"] as const;
const RESERVED_TLDS = ["test", "example", "invalid", "localhost"] as const;
const SINKS = ["delivered", "bounced", "complained", "suppressed"] as const;
const LABEL_CHARS = new Set("abcdefghijklmnopqrstuvwxyz0123456789_-+.".split(""));
const ALNUM_PLUS = new Set("abcdefghijklmnopqrstuvwxyz0123456789_-+".split(""));
const DOMAIN_CHARS = new Set("abcdefghijklmnopqrstuvwxyz0123456789-".split(""));

function allIn(text: string, allowed: ReadonlySet<string>): boolean {
  for (let index = 0; index < text.length; index += 1) {
    if (!allowed.has(text.charAt(index))) return false;
  }
  return true;
}

function isVisibleAscii(text: string): boolean {
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    if (code < 0x21 || code > 0x7e) return false;
  }
  return true;
}

function sinkLocalPartOk(local: string): boolean {
  if (local.length > 64) return false;
  const plus = local.indexOf("+");
  const name = plus === -1 ? local : local.slice(0, plus);
  if (!(SINKS as readonly string[]).includes(name)) return false;
  if (plus === -1) return true;
  const label = local.slice(plus + 1);
  if (label === "") return false;
  if (!allIn(label, LABEL_CHARS)) return false;
  // groups between dots are non-empty and made of the dot-free alphabet
  return label.split(".").every((group) => group !== "" && allIn(group, ALNUM_PLUS));
}

export function oracle(input: unknown): boolean {
  if (typeof input !== "string") return false;
  if (input.length === 0 || input.length > 254) return false;
  // ASCII check BEFORE lower-casing: U+212A KELVIN SIGN lower-cases to "k".
  if (!isVisibleAscii(input)) return false;
  const pieces = input.toLowerCase().split("@");
  if (pieces.length !== 2) return false;
  const [local = "", domain = ""] = pieces;
  if (local === "" || domain === "") return false;
  const labels = domain.split(".");
  if (labels.some((label) => label === "" || !allIn(label, DOMAIN_CHARS))) {
    return false;
  }
  if (domain === "resend.dev") return sinkLocalPartOk(local);
  const last = labels[labels.length - 1] ?? "";
  if (labels.length >= 2 && (RESERVED_TLDS as readonly string[]).includes(last)) return true;
  return RESERVED_DOMAINS.some(
    (reserved) => domain === reserved || domain.endsWith(`.${reserved}`),
  );
}

/** mulberry32: a small seeded generator, so a failing sample can be replayed from its seed. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LOCALS = [
  "a",
  "A",
  "ana.b",
  "x+y",
  "n_1",
  "n-1",
  "delivered",
  "bounced+t1",
  "Complained+X",
  "suppressed+a+b",
  "delivered+",
  "delivered++x",
  "delivered+a.b",
  "delivered+a..b",
  "delivered+.x",
  "delivered+x.",
  "delivered.x",
  "deliveredx",
  "delivered+é",
  "x%gmail.com",
  "q'x",
  "ZZ",
];
const DOMAINS = [
  "example.com",
  "example.net",
  "example.org",
  "Example.COM",
  "x.example.com",
  "a.b.example.net",
  "WWW.EXAMPLE.ORG",
  "example.co.uk",
  "example.com.au",
  "notexample.com",
  "myexample.org",
  "example.com.evil.io",
  "example.net.evil.io",
  "x.test",
  "a.b.test",
  "example.test",
  "X.EXAMPLE",
  "x.invalid",
  "x.localhost",
  "x.tests",
  "x.test.com",
  "test",
  "example",
  "invalid",
  "localhost",
  "testing.com",
  "gmail.com",
  "resend.dev",
  "RESEND.DEV",
  "sub.resend.dev",
  "myresend.dev",
  "resend.dev.evil.io",
  "example.test.",
  ".example.com",
  "a..example.com",
  "ex ample.com",
  "[127.0.0.1]",
  "1.2.3.4",
  "xn--e1afmkfd.example.com",
  "e\u0301xample.com",
  "\u212Aay.test",
];
const MUTATIONS: ReadonlyArray<(address: string) => string> = [
  (a) => a,
  (a) => a,
  (a) => a,
  (a) => ` ${a}`,
  (a) => `${a} `,
  (a) => `${a}\n`,
  (a) => `${a}@gmail.com`,
  (a) => `"${a}"`,
  (a) => `<${a}>`,
  (a) => `${a},b@gmail.com`,
  (a) => a.toUpperCase(),
  (a) => a.replace("@", "@@"),
  (a) => a.replace("@", ""),
  (a) => `${"x".repeat(300)}${a}`,
];

/** `count` addresses built from the lists above, each with its own seed-derived mutation. */
export function sampleAddresses(seed: number, count: number): string[] {
  const next = seeded(seed);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)] as T;
  return Array.from({ length: count }, () => pick(MUTATIONS)(`${pick(LOCALS)}@${pick(DOMAINS)}`));
}
