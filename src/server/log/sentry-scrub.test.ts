import type { ErrorEvent, EventHint } from "@sentry/nextjs";
import { describe, expect, it } from "vitest";
import { REDACTED, scrubSentryEvent } from "./sentry-scrub";

// NUT-116 AC-4 (architecture section 8, S4): `scrubSentryEvent` is a pure allow-list. Synthetic
// placeholders only (D-005): no real name, address, date of birth or secret.

const PLACEHOLDERS = {
  email: "user@example.test",
  dateOfBirth: "2000-01-01",
  password: "TEST_ONLY_NOT_A_SECRET_PASSWORD",
  cookie: "session=TEST_ONLY_COOKIE_VALUE",
};
const REQUEST_ID = "req-0123456789";
const PRISMA_MESSAGE = `Invalid \`prisma.user.create()\` invocation: Unique constraint failed on the fields: (\`email\`) for ${PLACEHOLDERS.email}`;

/** An event as the SDK builds it for a failed request, with personal data planted in every field. */
function dirtyEvent() {
  return {
    event_id: "0123456789abcdef0123456789abcdef",
    timestamp: 1_734_350_000.5,
    level: "error",
    platform: "node",
    environment: "preview",
    release: "0123abc",
    server_name: "ip-10-0-0-1.example.test",
    message: PRISMA_MESSAGE,
    logentry: { message: PRISMA_MESSAGE, params: [PLACEHOLDERS.email] },
    sdk: {
      name: "sentry.javascript.nextjs",
      version: "11.27.0",
      integrations: ["Http", "Prisma"],
      packages: [{ name: "npm:@sentry/nextjs", version: "11.27.0" }],
    },
    fingerprint: ["{{ default }}"],
    transaction: `POST /register?dob=${PLACEHOLDERS.dateOfBirth}#${PLACEHOLDERS.email}`,
    tags: { request_id: REQUEST_ID, email: PLACEHOLDERS.email },
    request: {
      url: `https://app.example.test/register?email=${PLACEHOLDERS.email}`,
      headers: { cookie: PLACEHOLDERS.cookie },
      data: { dateOfBirth: PLACEHOLDERS.dateOfBirth, password: PLACEHOLDERS.password },
      cookies: { session: PLACEHOLDERS.cookie },
      query_string: `email=${PLACEHOLDERS.email}`,
    },
    user: { id: "user-1", email: PLACEHOLDERS.email, ip_address: "203.0.113.7" },
    contexts: { runtime: { name: "node" }, device: { name: PLACEHOLDERS.email } },
    extra: { body: { dateOfBirth: PLACEHOLDERS.dateOfBirth } },
    breadcrumbs: [{ message: `GET /x?e=${PLACEHOLDERS.email}` }],
    modules: { next: "16.5.0" },
    spans: [{ description: PRISMA_MESSAGE }],
    exception: {
      values: [
        {
          type: "PrismaClientKnownRequestError",
          value: PRISMA_MESSAGE,
          module: "should-not-survive",
          mechanism: {
            type: "auto.function.nextjs.on_request_error",
            handled: false,
            data: { email: PLACEHOLDERS.email },
          },
          stacktrace: {
            frames: [
              {
                filename: "app:///_next/server/chunks/register.js",
                abs_path: "/var/task/.next/server/chunks/register.js",
                module: "register",
                function: "registerUser",
                lineno: 42,
                colno: 7,
                in_app: true,
                pre_context: ["const a = 1;"],
                context_line: "throw new Error(message);",
                post_context: ["return a;"],
                vars: { email: PLACEHOLDERS.email, password: PLACEHOLDERS.password },
                local_secret: PLACEHOLDERS.password,
              },
            ],
          },
        },
      ],
    },
  };
}

function everyPlaceholderAbsentFrom(text: string): void {
  for (const value of Object.values(PLACEHOLDERS)) expect(text).not.toContain(value);
  expect(text).not.toContain("203.0.113.7");
}

describe("scrubSentryEvent: allow-list (AC-4)", () => {
  const scrubbed = scrubSentryEvent(dirtyEvent());

  it("keeps the allow-listed fields", () => {
    expect(scrubbed).toMatchObject({
      event_id: "0123456789abcdef0123456789abcdef",
      timestamp: 1_734_350_000.5,
      level: "error",
      platform: "node",
      environment: "preview",
      release: "0123abc",
      sdk: {
        name: "sentry.javascript.nextjs",
        version: "11.27.0",
        integrations: ["Http", "Prisma"],
      },
    });
  });

  // SEC-01 (architecture v1.0.27 R3): the SDK names a request by its raw path, and a shape check
  // cannot tell a static word from a value, so `transaction` and `fingerprint` are dropped.
  it.each([
    "GET /diary/2026-12-20",
    "POST /diary/[date]",
    "GET /u/asha",
    `POST /register?dob=${PLACEHOLDERS.dateOfBirth}#${PLACEHOLDERS.email}`,
  ])("drops the transaction %s", (transaction) => {
    const result = scrubSentryEvent({ ...dirtyEvent(), transaction });
    expect(result).not.toHaveProperty("transaction");
    expect(JSON.stringify(result)).not.toContain(transaction);
  });

  it.each([[["user@example.test"]], [["{{ default }}"]], [["a", "b"]]])(
    "drops the fingerprint %j",
    (fingerprint) => {
      const result = scrubSentryEvent({ ...dirtyEvent(), fingerprint });
      expect(result).not.toHaveProperty("fingerprint");
    },
  );

  it("keeps only tags.request_id", () => {
    expect(scrubbed.tags).toEqual({ request_id: REQUEST_ID });
  });

  it.each([
    "request",
    "user",
    "contexts",
    "extra",
    "breadcrumbs",
    "server_name",
    "modules",
    "spans",
    "logentry",
  ])("drops the top-level key %s", (key) => {
    expect(Object.keys(scrubbed)).not.toContain(key);
  });

  it("keeps stack frames limited to the allow-listed keys, with no vars", () => {
    const frame = scrubbed.exception?.values[0]?.stacktrace?.frames[0];
    expect(frame).toEqual({
      filename: "app:///_next/server/chunks/register.js",
      abs_path: "/var/task/.next/server/chunks/register.js",
      module: "register",
      function: "registerUser",
      lineno: 42,
      colno: 7,
      in_app: true,
      pre_context: ["const a = 1;"],
      context_line: "throw new Error(message);",
      post_context: ["return a;"],
    });
  });

  it("keeps only type, mechanism type and handled of an exception, and redacts a Prisma-style message", () => {
    const [exception] = scrubbed.exception?.values ?? [];
    expect(exception).toMatchObject({
      type: "PrismaClientKnownRequestError",
      value: REDACTED,
      mechanism: { type: "auto.function.nextjs.on_request_error", handled: false },
    });
    expect(Object.keys(exception ?? {}).sort()).toEqual([
      "mechanism",
      "stacktrace",
      "type",
      "value",
    ]);
    expect(Object.keys(exception?.mechanism ?? {}).sort()).toEqual(["handled", "type"]);
  });

  it("redacts the top-level message too", () => {
    expect(scrubbed.message).toBe(REDACTED);
  });

  it("the whole serialised event holds none of the placeholders", () => {
    everyPlaceholderAbsentFrom(JSON.stringify(scrubbed));
  });

  it("does not change the event it was given, and is idempotent", () => {
    const input = dirtyEvent();
    const before = JSON.stringify(input);
    const first = scrubSentryEvent(input);
    expect(JSON.stringify(input)).toBe(before);
    expect(scrubSentryEvent(first)).toEqual(first);
  });
});

describe("scrubSentryEvent: free text (AC-4)", () => {
  it.each(["DEV_FAIL_PROBE", "A", "INTERNAL", `A${"B".repeat(63)}`])(
    "keeps the fixed code %s as an exception value and as a message",
    (code) => {
      const result = scrubSentryEvent({ message: code, exception: { values: [{ value: code }] } });
      expect(result.message).toBe(code);
      expect(result.exception?.values[0]?.value).toBe(code);
    },
  );

  it.each([
    ["lower case", "dev_fail_probe"],
    ["a leading digit", "1ABC"],
    ["a space", "DEV FAIL"],
    ["too long (65)", `A${"B".repeat(64)}`],
    ["an e-mail address", PLACEHOLDERS.email],
    ["a date of birth", PLACEHOLDERS.dateOfBirth],
    ["a trailing newline", "DEV_FAIL_PROBE\n"],
    ["empty", ""],
    ["a Prisma message", PRISMA_MESSAGE],
  ])("redacts %s", (_label, text) => {
    const result = scrubSentryEvent({ message: text, exception: { values: [{ value: text }] } });
    expect(result.message).toBe(REDACTED);
    expect(result.exception?.values[0]?.value).toBe(REDACTED);
  });

  it("omits message and value when the event has none", () => {
    const result = scrubSentryEvent({ exception: { values: [{ type: "Error" }] } });
    expect(result).not.toHaveProperty("message");
    expect(result.exception?.values[0]).not.toHaveProperty("value");
  });

  it("redacts an exception type that is not a class name", () => {
    const result = scrubSentryEvent({ exception: { values: [{ type: PLACEHOLDERS.email }] } });
    expect(result.exception?.values[0]?.type).toBe(REDACTED);
  });
});

describe("scrubSentryEvent: values that are not what they should be (AC-4)", () => {
  it.each([null, undefined, "text", 42, [], true])("gives an empty event for %j", (input) => {
    expect(scrubSentryEvent(input)).toEqual({});
  });

  it("drops fields of the wrong type or format instead of passing them on", () => {
    const result = scrubSentryEvent({
      event_id: PLACEHOLDERS.email,
      timestamp: "now",
      level: PLACEHOLDERS.email,
      platform: "node js with spaces",
      environment: PLACEHOLDERS.email,
      release: PLACEHOLDERS.dateOfBirth,
      fingerprint: "{{ default }}",
      transaction: 7,
      tags: { request_id: `${REQUEST_ID} injected` },
      exception: {
        values: ["text", null, { stacktrace: { frames: ["x", { lineno: Number.NaN }] } }],
      },
    });
    expect(result).toEqual({ exception: { values: [{ stacktrace: { frames: [{}] } }] } });
  });

  it.each([PLACEHOLDERS.email, PLACEHOLDERS.dateOfBirth, "Preview", "has space"])(
    "drops an environment or release that is not a plain word or commit hash: %s",
    (bad) => {
      const result = scrubSentryEvent({ environment: bad, release: bad });
      expect(result).not.toHaveProperty("environment");
      expect(result).not.toHaveProperty("release");
    },
  );

  it("drops SDK details that are not names, versions or packages", () => {
    const result = scrubSentryEvent({
      sdk: {
        name: PLACEHOLDERS.email,
        version: PLACEHOLDERS.dateOfBirth,
        integrations: ["Http", PLACEHOLDERS.email],
        packages: [
          { name: PLACEHOLDERS.email, version: "11.27.0" },
          { name: "npm:@sentry/nextjs" },
        ],
      },
    });
    expect(result).toEqual({ sdk: { integrations: ["Http"], packages: [] } });
  });

  it("drops tags.request_id when it is not a valid request ID", () => {
    expect(scrubSentryEvent({ tags: { request_id: "short" } })).not.toHaveProperty("tags");
    expect(scrubSentryEvent({ tags: { request_id: 12345678 } })).not.toHaveProperty("tags");
  });

  it("replaces a mechanism type that is not a short word, because the SDK requires one", () => {
    const result = scrubSentryEvent({
      exception: { values: [{ mechanism: { type: PLACEHOLDERS.email, handled: true } }] },
    });
    expect(result.exception?.values[0]?.mechanism).toEqual({ type: REDACTED, handled: true });
    everyPlaceholderAbsentFrom(JSON.stringify(result));
  });

  it("fits the SDK's beforeSend hook as it is, without a cast (T6, architecture section 8 S4)", () => {
    type BeforeSend = (event: ErrorEvent, hint: EventHint) => ErrorEvent | null;
    const hook: BeforeSend = scrubSentryEvent;
    const event: ErrorEvent = { type: undefined, level: "error", message: PRISMA_MESSAGE };
    expect(hook(event, {})).toMatchObject({ level: "error", message: REDACTED });
  });

  it("never returns null, so a report is kept without its detail", () => {
    expect(scrubSentryEvent(null)).toEqual({});
    expect(scrubSentryEvent("text")).toEqual({});
  });
});
