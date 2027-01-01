import { expect, test, type Page, type Request } from "@playwright/test";
import { LOCAL_DATABASE_URL } from "../playwright.config";
import { Prisma } from "../src/generated/prisma/client";
import { MESSAGES } from "../tests/acceptance/nut-17/oracle";
import { connect } from "../tests/integration/setup";
import { GUEST_STATE, fillRegisterForm, openRegister, uniqueCredentials } from "./support/auth";

// NUT-17 QA, AC7-05 and AC9-05: a crafted request that skips the browser. The browser's own Server
// Action POST (header `Next-Action`, body = the serialised arguments) is captured from a refused
// submit, then replayed with changes. The server must validate again (AC-7), refuse a foreign
// origin (AC-9) and never answer with a stack trace.

test.use({ storageState: GUEST_STATE });
test.skip(
  ({ browserName }) => browserName !== "chromium",
  "request-level check, one engine is enough",
);

interface Captured {
  readonly url: string;
  readonly headers: Record<string, string>;
  readonly body: string;
  readonly original: { username: string; email: string; password: string };
}

/** Submits a refused password so nothing is created, and returns the action request as sent. */
async function capture(page: Page): Promise<Captured> {
  await openRegister(page);
  const original = { ...uniqueCredentials("rep"), password: "Password1" };
  const seen = page.waitForRequest(
    (request: Request) =>
      request.method() === "POST" && request.headers()["next-action"] !== undefined,
  );
  await fillRegisterForm(page, original);
  await page.getByRole("button", { name: "Create account" }).click();
  const request = await seen;
  const drop = new Set(["cookie", "content-length", "host", "connection", "accept-encoding"]);
  const headers = Object.fromEntries(
    Object.entries(request.headers()).filter(([name]) => !drop.has(name)),
  );
  return { url: request.url(), headers, body: request.postData() ?? "", original };
}

/** Whether an account with this email exists (counts are unreliable: other specs register in parallel). */
async function accountExists(email: string): Promise<boolean> {
  const database = connect(process.env["DATABASE_URL"] ?? LOCAL_DATABASE_URL);
  try {
    const [row] = await database.$queryRaw<{ n: number }[]>(
      Prisma.sql`SELECT count(*)::int AS n FROM app_user WHERE email = ${email.toLowerCase()}`,
    );
    return (row?.n ?? 0) > 0;
  } finally {
    await database.$disconnect();
  }
}

function withValues(captured: Captured, changes: Partial<Captured["original"]>): string {
  const next = { ...captured.original, ...changes };
  let body = captured.body;
  for (const field of ["username", "email", "password"] as const) {
    body = body.replace(JSON.stringify(captured.original[field]), JSON.stringify(next[field]));
  }
  return body;
}

test.describe("AC7-05 replayed Server Action calls are validated again", () => {
  test("a too-short User ID, a listed password, a bad email and swapped fields are all refused and create nothing", async ({
    page,
    request,
  }) => {
    const captured = await capture(page);
    expect(captured.body).toContain(captured.original.username);
    const good = uniqueCredentials("good");
    const cases: [string, string, string][] = [
      [
        "short User ID",
        withValues(captured, { username: "ab", email: good.email, password: good.password }),
        MESSAGES.usernameInvalid,
      ],
      [
        "listed password",
        withValues(captured, { username: good.username, email: good.email, password: "Password1" }),
        MESSAGES.passwordCommon,
      ],
      [
        "bad email",
        withValues(captured, {
          username: good.username,
          email: "not-an-email",
          password: good.password,
        }),
        MESSAGES.emailInvalid,
      ],
      [
        "swapped fields",
        withValues(captured, {
          username: good.email,
          email: good.password,
          password: good.username,
        }),
        MESSAGES.usernameInvalid,
      ],
      [
        "short password",
        withValues(captured, { username: good.username, email: good.email, password: "a1" }),
        MESSAGES.passwordRules,
      ],
    ];
    for (const [name, body, message] of cases) {
      const response = await request.post(captured.url, {
        headers: captured.headers,
        data: body,
        maxRedirects: 0,
      });
      const text = await response.text();
      expect(response.status(), name).toBeLessThan(500);
      expect(text, name).toContain(message);
      expect(text, name).not.toMatch(/Too small|Invalid input|expected string|\bat \S+ \(/);
      expect(response.headers()["set-cookie"], name).toBeUndefined();
    }
    expect(await accountExists(good.email)).toBe(false);
    expect(await accountExists(captured.original.email)).toBe(false);
  });

  test("an altered action id, a malformed body, a 2 MB body and a wrong content type fail cleanly", async ({
    page,
    request,
  }) => {
    const captured = await capture(page);
    const attempts: [
      string,
      () => Promise<{ status: number; text: string; headers: Record<string, string> }>,
    ][] = [
      [
        "altered action id",
        async () => {
          const response = await request.post(captured.url, {
            headers: { ...captured.headers, "next-action": "0".repeat(42) },
            data: captured.body,
            maxRedirects: 0,
            failOnStatusCode: false,
          });
          return {
            status: response.status(),
            text: await response.text(),
            headers: response.headers(),
          };
        },
      ],
      [
        "truncated body",
        async () => {
          const response = await request.post(captured.url, {
            headers: captured.headers,
            data: captured.body.slice(0, 20),
            maxRedirects: 0,
            failOnStatusCode: false,
          });
          return {
            status: response.status(),
            text: await response.text(),
            headers: response.headers(),
          };
        },
      ],
      [
        "2 MB body",
        async () => {
          const response = await request.post(captured.url, {
            headers: captured.headers,
            data: `[{"username":"a","email":"b","password":"${"x".repeat(2 * 1024 * 1024)}"}]`,
            maxRedirects: 0,
            failOnStatusCode: false,
          });
          return {
            status: response.status(),
            text: await response.text(),
            headers: response.headers(),
          };
        },
      ],
      [
        "wrong content type",
        async () => {
          const response = await request.post(captured.url, {
            headers: { ...captured.headers, "content-type": "application/x-www-form-urlencoded" },
            data: "username=a&password=b",
            maxRedirects: 0,
            failOnStatusCode: false,
          });
          return {
            status: response.status(),
            text: await response.text(),
            headers: response.headers(),
          };
        },
      ],
    ];
    for (const [name, run] of attempts) {
      const { status, text, headers } = await run();
      // A body the framework cannot even parse is answered by Next.js itself with a bare 500
      // (observation O-3, also for a body over its 1 MB limit: no stack, no data, nothing created); every other replay is a 4xx or 200.
      if (name === "truncated body" || name === "2 MB body")
        expect(status, name).toBeGreaterThanOrEqual(400);
      else expect(status, name).toBeLessThan(500);
      expect(text, name).not.toMatch(/\bat \S+ \(|node_modules|Error:|stack/i);
      expect(headers["content-security-policy"], name).toMatch(/nonce-/);
      expect(headers["x-content-type-options"], name).toBe("nosniff");
      expect(headers["set-cookie"], name).toBeUndefined();
    }
    expect(await accountExists(captured.original.email)).toBe(false);
  });
});

test.describe("AC9-05 the Server Action refuses a foreign origin", () => {
  test("a replay with Origin https://evil.example and the real Host creates nothing and sets no cookie, while the same call from our origin works", async ({
    page,
    request,
    baseURL,
  }) => {
    const captured = await capture(page);
    const fresh = uniqueCredentials("orig");
    const body = withValues(captured, fresh);
    for (const origin of [
      "https://evil.example",
      "null",
      `${baseURL ?? ""}.evil.example`,
      "http://localhost:9",
    ]) {
      const response = await request.post(captured.url, {
        headers: { ...captured.headers, origin, referer: `${origin}/` },
        data: body,
        maxRedirects: 0,
        failOnStatusCode: false,
      });
      expect(response.headers()["set-cookie"] ?? "", origin).not.toContain("session_token");
      expect(response.headers()["x-action-redirect"], origin).toBeUndefined();
      expect(response.status(), origin).toBeGreaterThanOrEqual(400);
    }
    expect(await accountExists(fresh.email)).toBe(false);

    // Positive control: the same request from our own origin is accepted (it creates the account, and,
    // since NUT-117, signs nobody in).
    const own = await request.post(captured.url, {
      headers: { ...captured.headers, origin: new URL(baseURL ?? "").origin },
      data: body,
      maxRedirects: 0,
      failOnStatusCode: false,
    });
    expect(own.status()).toBe(200);
    expect(own.headers()["set-cookie"]).toBeUndefined();
    expect(await accountExists(fresh.email)).toBe(true);
  });
});
