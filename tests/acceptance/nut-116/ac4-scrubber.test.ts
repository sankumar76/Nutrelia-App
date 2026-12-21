import { describe, expect, it } from "vitest";
import { REDACTED, scrubSentryEvent } from "@/server/log/sentry-scrub";

// QA for NUT-116 AC-4 (scrubber) and the data-minimisation half of AC-5, at unit level and from an
// independent oracle: the allow-list of top-level event keys and the fixed-code rule are typed here
// from the AC and architecture section 8 S4, then a hostile event is pushed through. Placeholders
// are synthetic (D-005): none is a real person's value.

const EMAIL = "user@example.test";
const DOB = "2000-01-01";
const PASSWORD = "PLACEHOLDER-NOT-A-SECRET-password-0001";
const COOKIE = "session=PLACEHOLDER-NOT-A-SECRET-cookie-0002";
const AUTH = "Bearer PLACEHOLDER-NOT-A-SECRET-header-0003";
const IP = "203.0.113.5";
const HANDLE = "Sana_Probe";
const PLACEHOLDERS = [EMAIL, DOB, PASSWORD, COOKIE, AUTH, IP, HANDLE, "PLACEHOLDER"];

/** Top-level keys an event may hold after scrubbing (S4). Anything else is a leak path. */
const ALLOWED_TOP_LEVEL = new Set([
  "type",
  "event_id",
  "timestamp",
  "level",
  "platform",
  "environment",
  "release",
  "message",
  "sdk",
  "tags",
  "exception",
]);
/** Keys the AC says are dropped. They must be absent at any depth of the result. */
const DROPPED = [
  "request",
  "user",
  "contexts",
  "extra",
  "breadcrumbs",
  "server_name",
  "modules",
  "vars",
  "spans",
  "debug_meta",
  "measurements",
  "_meta",
  "transaction",
  "fingerprint",
];

function allKeys(value: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const item of value as unknown[]) allKeys(item, found);
  else if (typeof value === "object" && value !== null)
    for (const [key, child] of Object.entries(value)) {
      found.add(key);
      allKeys(child, found);
    }
  return found;
}

function hostileEvent(): Record<string, unknown> {
  return {
    event_id: "0123456789abcdef0123456789abcdef",
    timestamp: 1_734_350_000.5,
    level: "error",
    platform: "node",
    environment: "ci",
    release: "0123456789abcdef0123456789abcdef01234567",
    message: `Unique constraint failed on the fields: (\`email\`) = ${EMAIL} dob ${DOB}`,
    server_name: "qa-host-01",
    modules: { next: "16.0.0", [HANDLE]: "1.0.0" },
    request: {
      url: `http://localhost/register?email=${EMAIL}&dob=${DOB}`,
      method: "POST",
      headers: { cookie: COOKIE, authorization: AUTH, "x-forwarded-for": IP },
      cookies: { session: COOKIE },
      data: { email: EMAIL, password: PASSWORD, dateOfBirth: DOB },
      query_string: `email=${EMAIL}`,
      env: { REMOTE_ADDR: IP },
    },
    user: { id: "u1", email: EMAIL, username: HANDLE, ip_address: IP },
    contexts: {
      trace: { trace_id: "a".repeat(32) },
      runtime: { name: "node" },
      device: { name: HANDLE },
    },
    extra: { body: { email: EMAIL, password: PASSWORD }, dob: DOB },
    breadcrumbs: [{ message: `POST /register ${EMAIL}`, data: { password: PASSWORD } }],
    spans: [{ description: `SELECT * FROM users WHERE email = '${EMAIL}'` }],
    measurements: { ttfb: { value: 1 } },
    debug_meta: { images: [{ code_file: `/home/${HANDLE}/app.js` }] },
    _meta: { request: { data: { email: { "": { rem: [["x", "s"]] } } } } },
    tags: {
      email: EMAIL,
      handle: HANDLE,
      request_id: "sin1::iad1::abcde-1734350000000-0123456789ab",
    },
    transaction: `POST /register?email=${EMAIL}#${DOB}`,
    fingerprint: ["{{ default }}"],
    sdk: {
      name: "sentry.javascript.nextjs",
      version: "11.27.0",
      integrations: ["Http", "Prisma", `Custom ${EMAIL}`],
      packages: [
        { name: "npm:@sentry/nextjs", version: "11.27.0" },
        { name: `npm:${EMAIL}`, version: "1.0.0" },
      ],
    },
    exception: {
      values: [
        {
          type: "PrismaClientKnownRequestError",
          value: `Invalid prisma.user.create() invocation: email ${EMAIL}, password ${PASSWORD}, dob ${DOB}`,
          mechanism: {
            type: "auto.node.onerror",
            handled: false,
            data: { email: EMAIL },
            meta: { dob: DOB },
          },
          stacktrace: {
            frames: [
              {
                filename: "/app/.next/server/chunks/ssr/x.js",
                abs_path: "/app/.next/server/chunks/ssr/x.js",
                function: "createUser",
                lineno: 12,
                colno: 3,
                in_app: true,
                vars: { email: EMAIL, password: PASSWORD, body: { dateOfBirth: DOB } },
                pre_context: ["const a = 1;"],
                context_line: "await db.user.create({ data });",
                post_context: ["return a;"],
              },
            ],
          },
        },
        { type: EMAIL, value: DOB, mechanism: { type: EMAIL } },
      ],
    },
  };
}

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

describe("QA-4.1 a hostile event leaves with no personal data (AC-4, AC-5)", () => {
  const result = scrubSentryEvent(hostileEvent());
  const text = JSON.stringify(result);

  it.each(PLACEHOLDERS)("the serialised result does not contain %s", (placeholder) => {
    expect(text).not.toContain(placeholder);
    expect(text).not.toContain(encodeURIComponent(placeholder));
  });

  it("holds only allow-listed top-level keys", () => {
    for (const key of Object.keys(result))
      expect(ALLOWED_TOP_LEVEL, `top-level key "${key}"`).toContain(key);
  });

  it("holds none of the dropped keys at any depth", () => {
    const keys = allKeys(JSON.parse(text));
    for (const key of DROPPED) expect(keys, `key "${key}"`).not.toContain(key);
    for (const key of ["cookie", "authorization", "headers", "data", "password", "email"]) {
      expect(keys, `key "${key}"`).not.toContain(key);
    }
  });

  it("redacts the message and every exception value, type and mechanism type that is not a fixed code", () => {
    expect(result.message).toBe(REDACTED);
    const values = result.exception?.values ?? [];
    expect(values).toHaveLength(2);
    expect(values[0]?.value).toBe(REDACTED);
    expect(values[1]?.value).toBe(REDACTED);
    expect(values[1]?.type).toBe(REDACTED);
    expect(values[1]?.mechanism?.type).toBe(REDACTED);
  });

  it("keeps what is safe: the class name, the stack frame positions, the request ID tag and a clean release", () => {
    expect(result.exception?.values[0]?.type).toBe("PrismaClientKnownRequestError");
    expect(result.exception?.values[0]?.stacktrace?.frames[0]).toMatchObject({
      function: "createUser",
      lineno: 12,
      in_app: true,
    });
    expect(result.tags).toEqual({ request_id: "sin1::iad1::abcde-1734350000000-0123456789ab" });
    expect(result.release).toBe("0123456789abcdef0123456789abcdef01234567");
    expect(result.environment).toBe("ci");
  });

  it("drops transaction and fingerprint altogether (architecture v1.0.27 R3, SEC-01)", () => {
    expect(JSON.parse(text)).not.toHaveProperty("transaction");
    expect(JSON.parse(text)).not.toHaveProperty("fingerprint");
    for (const event of [
      { fingerprint: [EMAIL] },
      { fingerprint: ["{{ default }}"] },
      { transaction: "GET /u/Sana_Probe/verify/abcdef0123456789" },
      { transaction: "POST /register" },
    ]) {
      expect(JSON.parse(JSON.stringify(scrubSentryEvent(event)))).toEqual({});
    }
  });

  it("drops an SDK integration or package name that is not a name", () => {
    expect(result.sdk?.integrations).toEqual(["Http", "Prisma"]);
    expect(result.sdk?.packages).toEqual([{ name: "npm:@sentry/nextjs", version: "11.27.0" }]);
  });
});

describe("QA-4.2 free text survives only as a fixed code (AC-4)", () => {
  const messageOf = (value: unknown) => scrubSentryEvent({ message: value }).message;

  it.each([
    "INTERNAL",
    "P2002",
    "DEV_FAIL_PROBE",
    "A",
    `A${"B".repeat(63)}`, // 64 characters: the limit
  ])("keeps the fixed code %j", (value) => {
    expect(messageOf(value)).toBe(value);
  });

  it.each([
    ["65 characters", `A${"B".repeat(64)}`],
    ["lower case", "internal"],
    ["a digit first", "1INTERNAL"],
    ["an underscore first", "_INTERNAL"],
    ["a trailing line feed", "INTERNAL\n"],
    ["a second line holding data", `INTERNAL\n${EMAIL}`],
    ["a space", "INTERNAL ERROR"],
    ["a dash", "NOT-A-CODE"],
    ["an empty string", ""],
    ["an address", EMAIL],
    ["a date", DOB],
    ["a leading space", " INTERNAL"],
  ])("replaces %s with REDACTED", (_label, value) => {
    expect(messageOf(value)).toBe(REDACTED);
  });

  it.each([[123], [null], [{}], [["INTERNAL"]], [true]])(
    "drops a message that is not text (%j)",
    (value) => {
      expect(messageOf(value)).toBeUndefined();
    },
  );
});

describe("QA-4.3 shapes the SDK should never send are handled (AC-4)", () => {
  it.each([[null], [undefined], ["text"], [42], [[]], [true]])(
    "an event that is not an object (%j) gives an empty event, never null",
    (value) => {
      const result = scrubSentryEvent(value);
      expect(result).not.toBeNull();
      expect(Object.keys(JSON.parse(JSON.stringify(result)) as object)).toEqual([]);
    },
  );

  it("does not change its input (a frozen event goes through)", () => {
    const event = deepFreeze(hostileEvent());
    expect(() => scrubSentryEvent(event)).not.toThrow();
  });

  it("is stable: scrubbing a scrubbed event changes nothing", () => {
    const once = scrubSentryEvent(hostileEvent());
    expect(JSON.parse(JSON.stringify(scrubSentryEvent(once)))).toEqual(
      JSON.parse(JSON.stringify(once)),
    );
  });

  it("a __proto__ or constructor key in the input pollutes nothing and leaks nothing", () => {
    const polluted = JSON.parse(
      `{"__proto__":{"polluted":"${EMAIL}"},"constructor":{"prototype":{"polluted2":"${EMAIL}"}},"message":"INTERNAL"}`,
    ) as unknown;
    const result = scrubSentryEvent(polluted);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(({} as Record<string, unknown>)["polluted2"]).toBeUndefined();
    expect(JSON.stringify(result)).not.toContain(EMAIL);
    expect(result.message).toBe("INTERNAL");
  });

  it("survives exception values, frames and tags of the wrong type", () => {
    const result = scrubSentryEvent({
      exception: {
        values: [
          null,
          1,
          "x",
          [],
          { value: 5, type: 7, stacktrace: { frames: [null, 3, { lineno: "12", vars: 1 }] } },
        ],
      },
      tags: "request_id",
      sdk: { integrations: "Http", packages: "npm:@sentry/nextjs" },
      level: "loud",
      timestamp: "now",
      event_id: EMAIL,
      release: DOB,
      environment: EMAIL,
      platform: EMAIL,
    });
    const text = JSON.stringify(result);
    for (const placeholder of PLACEHOLDERS) expect(text).not.toContain(placeholder);
    expect(result.level).toBeUndefined();
    expect(result.event_id).toBeUndefined();
    expect(result.release).toBeUndefined();
    expect(result.environment).toBeUndefined();
    expect(result.platform).toBeUndefined();
  });

  it("keeps request_id only when it is a well-formed ID and drops every other tag", () => {
    expect(scrubSentryEvent({ tags: { request_id: "short" } }).tags).toBeUndefined();
    expect(scrubSentryEvent({ tags: { request_id: `${"a".repeat(8)}\n` } }).tags).toBeUndefined();
    expect(scrubSentryEvent({ tags: { request_id: EMAIL } }).tags).toBeUndefined();
    expect(scrubSentryEvent({ tags: { email: EMAIL } }).tags).toBeUndefined();
    expect(scrubSentryEvent({ tags: { request_id: "a".repeat(8), email: EMAIL } }).tags).toEqual({
      request_id: "a".repeat(8),
    });
  });
});
