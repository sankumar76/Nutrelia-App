import { randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import { bootUntilExit } from "./support/next-server";
import { startLoggedServer, qaPort, type LoggedServer } from "./support/nut-116-qa-server";
import { GUEST_STATE, formAlert } from "./support/auth";
import { acceptConsent } from "./support/consent";

// QA for NUT-116 against real `next start` processes of the production build, each with its own
// environment (AC-6 boot refusal, the no-DSN and DSN paths, the Vercel header rule, a database that is
// down so that the INTERNAL path and its log lines are real). The server's whole output is read.
// Server processes, not pages: run once, on Chromium. Synthetic data only (D-005); no real DSN.

test.skip(({ browserName }) => browserName !== "chromium");
test.describe.configure({ mode: "serial", timeout: 120_000 });
test.use({ storageState: GUEST_STATE });

// Built at run time so no credential-looking literal sits in the repository.
const SENTINEL = `qa116-sentinel-${randomBytes(6).toString("hex")}`;
const SYNTHETIC_DSN = `https://publickey@o0.ingest.example.test/1`;
const WELL_FORMED = /^[A-Za-z0-9:_-]{8,128}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
/** The 13 events of architecture 9.3 (QA's own copy). */
const CATALOGUE = new Set([
  "auth.login.succeeded",
  "auth.login.failed",
  "auth.login.throttled",
  "auth.login.error",
  "auth.logout",
  "auth.logout.repaired",
  "auth.logout.error",
  "register.failed",
  "auth.signup.throttled",
  "auth.throttle.failed",
  "auth.throttle.fault",
  "auth.throttle.bookkeeping_failed",
  "auth.throttle.ip_fallback",
]);
/** The email and health events (architecture 9.3, v1.0.27 R5; v1.0.29 C100 adds the last two). */
const OPS = new Set([
  "email.outbox.write_failed",
  "email.outbox.copy_failed",
  "email.provider.rejected",
  "email.provider.failed",
  "health.db.failed",
  "email.preview.recipient_refused",
  "email.outbox.purge_failed",
]);
const LOG_KEYS = new Set(["level", "event", "code", "reason", "status", "key_type", "requestId"]);

test.describe("QA-E3 AC-6: a refused SENTRY_ name stops the server at boot (spawned)", () => {
  const CASES: ReadonlyArray<readonly [string, string, string]> = [
    ["an S6 name", "SENTRY_TRACES_SAMPLE_RATE", "1"],
    ["SENTRY_SPOTLIGHT with a value", "SENTRY_SPOTLIGHT", "true"],
    ["a lower-case name", "sentry_debug", SENTINEL],
    ["a NEXT_PUBLIC_ name", "NEXT_PUBLIC_SENTRY_DSN", SENTINEL],
    ["SENTRY_ENVIRONMENT", "SENTRY_ENVIRONMENT", SENTINEL],
  ];

  CASES.forEach(([label, name, value], index) => {
    test(`${label}: exit 1, the name on screen, never the value, no Sentry output`, async () => {
      const result = await bootUntilExit(qaPort(index), {
        APP_ENV: "ci",
        EMAIL_TRANSPORT: "outbox",
        SENTRY_DSN: SYNTHETIC_DSN,
        [name]: value,
      });
      expect(result.code).toBe(1);
      expect(result.stderr).toContain(name);
      const all = `${result.stdout}\n${result.stderr}`;
      expect(all).not.toContain(SENTINEL);
      expect(all).not.toContain(SYNTHETIC_DSN);
      expect(all).not.toMatch(/\[Sentry\]/);
    });
  });

  test("an empty value is refused too (the name alone is enough)", async () => {
    const result = await bootUntilExit(qaPort(10), {
      APP_ENV: "ci",
      EMAIL_TRANSPORT: "outbox",
      SENTRY_SPOTLIGHT: "",
    });
    expect(result.code).toBe(1);
    expect(result.stderr).toContain("SENTRY_SPOTLIGHT");
  });
});

test.describe("QA-E4 AC-6 negative path: with and without a DSN the app serves normally (spawned)", () => {
  const DSN_CASES: ReadonlyArray<readonly [string, string | undefined]> = [
    ["no SENTRY_DSN", undefined],
    ["SENTRY_DSN alone (an address that does not exist)", SYNTHETIC_DSN],
  ];

  for (const [label, dsn] of DSN_CASES) {
    test(`${label}: pages, a handler and a 404 answer, each with an ID, and nothing Sentry prints`, async ({
      request,
    }, testInfo) => {
      const server = await startLoggedServer(qaPort(20 + (dsn === undefined ? 0 : 1)), {
        APP_ENV: "ci",
        EMAIL_TRANSPORT: "outbox",
        SENTRY_DSN: dsn,
      });
      try {
        testInfo.annotations.push({ type: "boot-ms", description: String(server.bootMs) });
        for (const [path, status] of [
          ["/login", 200],
          ["/register", 200],
          ["/api/live", 200],
          ["/qa-missing-116", 404],
        ] as const) {
          const response = await request.get(`${server.baseURL}${path}`, { maxRedirects: 0 });
          expect(response.status(), path).toBe(status);
          expect(response.headers()["x-request-id"], path).toMatch(WELL_FORMED);
        }
        const all = server.output().join("\n");
        expect(all).not.toContain("ingest.example.test");
        expect(all).not.toMatch(/\[Sentry\]/i);
      } finally {
        await server.stop();
      }
    });
  }
});

test.describe("QA-E5 AC-1 (R4): x-vercel-id is never an input, not even with VERCEL=1 emulated (spawned)", () => {
  let server: LoggedServer;
  test.beforeAll(async () => {
    server = await startLoggedServer(qaPort(30), {
      APP_ENV: "ci",
      EMAIL_TRANSPORT: "outbox",
      VERCEL: "1",
      // `development`, not `preview`: `APP_ENV=ci` on a preview deployment is the misconfiguration the
      // environment schema refuses at boot (NUT-98 SEC-02). This check is about `VERCEL=1` never making
      // `x-vercel-id` an input, so the server stays on `ci` (C100, T11).
      VERCEL_ENV: "development",
    });
  });
  test.afterAll(async () => {
    await server.stop();
  });

  test("a well-formed x-vercel-id is not used, a malformed one is not used, x-request-id never wins: always a UUID", async ({
    request,
  }) => {
    const vercelId = "sin1::iad1::qa116a-1734350000000-0123456789ab";
    const good = await request.get(`${server.baseURL}/login`, {
      headers: { "x-vercel-id": vercelId },
    });
    expect(good.headers()["x-request-id"]).toMatch(UUID);
    expect(good.headers()["x-request-id"]).not.toBe(vercelId);

    for (const bad of ["a".repeat(129), "sin1 iad1 qa116", "short", 'qa116"quote"id']) {
      const response = await request.get(`${server.baseURL}/login`, {
        headers: { "x-vercel-id": bad },
      });
      expect(response.headers()["x-request-id"], bad).toMatch(UUID);
    }

    const both = await request.get(`${server.baseURL}/login`, {
      headers: { "x-vercel-id": vercelId, "x-request-id": "client-chosen-id-0001" },
    });
    expect(both.headers()["x-request-id"]).toMatch(UUID);
    expect(both.headers()["x-request-id"]).not.toBe(vercelId);
    expect(both.headers()["x-request-id"]).not.toBe("client-chosen-id-0001");
  });

  test("neither the generated ID nor a client x-vercel-id is in the HTML of the page", async ({
    request,
  }) => {
    const vercelId = "sin1::iad1::qa116b-1734350000000-0123456789ab";
    const response = await request.get(`${server.baseURL}/login`, {
      headers: { "x-vercel-id": vercelId },
    });
    const body = await response.text();
    expect(body).not.toContain(vercelId);
    expect(body).not.toContain(response.headers()["x-request-id"] ?? "?");
  });
});

test.describe("QA-E6 AC-1, AC-2, NFR-04: a database that is down (spawned): the INTERNAL path and its log lines", () => {
  const DB_PROBE = `qa116-probe-${randomBytes(6).toString("hex")}`;
  const DEAD_URL = `postgresql://qa116user:${DB_PROBE}@127.0.0.1:55999/qa116none`;
  let server: LoggedServer;

  test.beforeAll(async () => {
    server = await startLoggedServer(qaPort(40), {
      APP_ENV: "ci",
      EMAIL_TRANSPORT: "outbox",
      DATABASE_URL: DEAD_URL,
      DATABASE_URL_UNPOOLED: DEAD_URL,
      SENTRY_DSN: undefined,
    });
  });
  test.afterAll(async () => {
    await server.stop();
  });

  function expectLogLinesClean(): void {
    const lines = server.jsonLines();
    for (const line of lines) {
      for (const key of Object.keys(line))
        expect(LOG_KEYS, `log key "${key}" in ${JSON.stringify(line)}`).toContain(key);
      if ("requestId" in line) expect(line["requestId"]).toMatch(WELL_FORMED);
    }
    const all = server.output().join("\n");
    expect(all).not.toContain(DB_PROBE);
    expect(all).not.toContain("127.0.0.1:55999");
  }

  test("/api/health answers 503 with the fixed body and an ID; the log line names a reason, never the URL or password", async ({
    request,
  }) => {
    const response = await request.get(`${server.baseURL}/api/health`);
    expect(response.status()).toBe(503);
    expect(await response.json()).toEqual({ status: "error", db: "down" });
    expect(response.headers()["x-request-id"]).toMatch(WELL_FORMED);
    // QLT-01 / AC-1 (a): one JSON line, a fixed event name, an allow-listed reason, and THIS request's ID.
    const id = response.headers()["x-request-id"];
    await expect
      .poll(() => server.jsonLines().filter((line) => line["event"] === "health.db.failed").length)
      .toBeGreaterThan(0);
    const healthLines = server.jsonLines().filter((line) => line["event"] === "health.db.failed");
    expect(healthLines).toHaveLength(1);
    expect(healthLines[0]).toMatchObject({ level: "error", requestId: id });
    expect(Object.keys(healthLines[0] ?? {}).sort()).toEqual([
      "event",
      "level",
      "reason",
      "requestId",
    ]);
    expect(server.output().some((line) => line.startsWith("health: database check failed"))).toBe(
      false,
    );
    expectLogLinesClean();
  });

  test("a log-in while the database is down: INTERNAL, the ID comes back in the action result, one line carries it, the page never shows it", async ({
    page,
  }) => {
    const identifier = "qa116-nobody-login";
    const password = "qa116-wrong-password-0002";
    await page.goto(`${server.baseURL}/login`);
    await page.getByLabel("User ID or email").fill(identifier);
    await page.getByLabel("Password", { exact: true }).fill(password);
    const posted = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" && new URL(response.url()).pathname === "/login",
    );
    await page.getByRole("button", { name: "Log in" }).click();
    const response = await posted;
    const id = response.headers()["x-request-id"];
    expect(id).toMatch(WELL_FORMED);
    await expect(formAlert(page)).toBeVisible();

    // AC-1: the Result carries the ID (set at the action boundary) ...
    expect(await response.text()).toContain(id ?? "?");
    // ... and no person is shown it.
    expect(await page.content()).not.toContain(id ?? "?");
    expect(await formAlert(page).innerText()).not.toContain(id ?? "?");

    // AC-1: every log line of this request carries the same ID, and there is at least one.
    await expect
      .poll(() => server.jsonLines().filter((line) => line["requestId"] === id).length)
      .toBeGreaterThan(0);
    for (const line of server.jsonLines().filter((entry) => entry["requestId"] === id)) {
      expect(CATALOGUE.has(String(line["event"])), `event ${String(line["event"])}`).toBe(true);
    }
    // AC-2, NFR-04: nothing the person typed is in the output.
    const all = server.output().join("\n");
    expect(all).not.toContain(identifier);
    expect(all).not.toContain(password);
    expectLogLinesClean();
  });

  test("a register while the database is down: the same, and no email, date of birth or password in any output line", async ({
    page,
  }) => {
    const typed = {
      username: "Qa116_Probe",
      email: "qa116.probe@example.test",
      dob: "1990-05-17",
      password: "Tr0ub4dor&3 horse qa116",
    };
    await page.goto(`${server.baseURL}/register`);
    await page.getByLabel("User ID").fill(typed.username);
    await page.getByLabel("Email").fill(typed.email);
    await page.getByLabel("Date of birth").fill(typed.dob);
    await page.getByLabel("Password", { exact: true }).fill(typed.password);
    await acceptConsent(page);
    const posted = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" && new URL(response.url()).pathname === "/register",
    );
    await page.getByRole("button", { name: "Create account" }).click();
    const id = (await posted).headers()["x-request-id"];
    expect(id).toMatch(WELL_FORMED);
    await expect(formAlert(page)).toBeVisible();
    expect(await page.content()).not.toContain(id ?? "?");

    await expect
      .poll(() => server.jsonLines().filter((line) => line["requestId"] === id).length)
      .toBeGreaterThan(0);
    const all = server.output().join("\n");
    for (const value of Object.values(typed))
      expect(all, `typed value ${value}`).not.toContain(value);
    expectLogLinesClean();
  });

  test("every JSON line that carries an event is one of the 13 auth events or the seven ops events", () => {
    const events = server.jsonLines().map((line) => String(line["event"]));
    expect(events.length).toBeGreaterThan(0);
    for (const event of events) expect(CATALOGUE.has(event) || OPS.has(event), event).toBe(true);
  });
});
