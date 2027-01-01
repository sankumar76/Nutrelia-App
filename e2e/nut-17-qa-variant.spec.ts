import { spawn, type ChildProcess } from "node:child_process";
import { expect, test } from "@playwright/test";
import config, { E2E_AUTH_SECRET, E2E_RATE_LIMIT_SECRET } from "../playwright.config";
import {
  GUEST_STATE,
  fillRegisterForm,
  openRegister,
  uniqueCredentials,
  expectCheckEmail,
  loginThroughForm,
} from "./support/auth";
import { variantPort } from "./support/variant-server";

// NUT-17 QA, variant servers (a second `next start` from the same build): AC9-09 the server refuses
// to boot without a usable BETTER_AUTH_SECRET and never prints it, and AC9-07 nothing sensitive
// reaches the server's stdout or stderr on any registration path. Chromium only.

test.skip(
  ({ browserName }) => browserName !== "chromium",
  "one engine is enough for server output",
);

const BASE_PORT = 3340;
const BOOT_MS = 90_000;

function serverEnv(overrides: Record<string, string | undefined>): NodeJS.ProcessEnv {
  const server = Array.isArray(config.webServer) ? config.webServer[0] : config.webServer;
  const env: NodeJS.ProcessEnv = { ...process.env, ...(server?.env ?? {}) };
  for (const [name, value] of Object.entries(overrides)) {
    if (value === undefined) Reflect.deleteProperty(env, name);
    else env[name] = value;
  }
  return env;
}

function run(
  port: string,
  overrides: Record<string, string | undefined>,
): { child: ChildProcess; output: () => string } {
  const child = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "--port", port],
    {
      env: serverEnv(overrides),
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let text = "";
  child.stdout.on("data", (chunk: Buffer) => (text += chunk.toString()));
  child.stderr.on("data", (chunk: Buffer) => (text += chunk.toString()));
  return { child, output: () => text };
}

async function waitUp(origin: string): Promise<void> {
  const deadline = Date.now() + BOOT_MS;
  for (;;) {
    try {
      if ((await fetch(`${origin}/api/live`)).ok) return;
    } catch {
      // not up yet
    }
    if (Date.now() > deadline) throw new Error("the variant server did not start in time");
    await new Promise((done) => setTimeout(done, 400));
  }
}

test.describe("AC9-09 BETTER_AUTH_SECRET is required and never printed", () => {
  for (const [name, value] of [
    ["missing", undefined],
    ["empty", ""],
    ["too short", "SENTINEL_TOO_SHORT_xxxxx"],
  ] as const) {
    test(`a server with a ${name} signing key exits with code 1 and names the variable, not the value`, async ({}, info) => {
      const port = String(BASE_PORT + info.parallelIndex);
      const { child, output } = run(port, { BETTER_AUTH_SECRET: value });
      const code = await new Promise<number | null>((resolveExit) => {
        const timer = setTimeout(() => {
          child.kill();
          resolveExit(null);
        }, 60_000);
        child.on("exit", (exitCode) => {
          clearTimeout(timer);
          resolveExit(exitCode);
        });
      });
      expect(code).toBe(1);
      expect(output()).toContain("BETTER_AUTH_SECRET");
      expect(output()).not.toContain("SENTINEL_TOO_SHORT");
    });
  }
});

test.describe("AC9-07 the server's own output never holds a credential", () => {
  test.use({ storageState: GUEST_STATE });

  test("happy path, taken User ID, existing email, common password and a refused body leave stdout and stderr clean", async ({
    browser,
  }, info) => {
    test.setTimeout(240_000);
    const port = variantPort(String(BASE_PORT + 40));
    const { child, output } = run(port, {});
    const origin = `http://localhost:${port}`;
    try {
      await waitUp(origin);
      const context = await browser.newContext({ baseURL: origin, storageState: GUEST_STATE });
      const page = await context.newPage();
      const first = uniqueCredentials("logs");
      const second = { ...uniqueCredentials("logs2"), email: first.email };
      const third = { ...uniqueCredentials("logs3"), username: first.username };
      const common = { ...uniqueCredentials("logs4"), password: "Password1" };
      const submit = async (credentials: typeof first) => {
        await openRegister(page);
        await fillRegisterForm(page, credentials);
        await page.getByRole("button", { name: "Create account" }).click();
      };
      await submit(first);
      await expectCheckEmail(page);
      // Sign-up sets no cookie; a log-in gives the session token that must reach no log line.
      await loginThroughForm(page, first.username, first.password);
      const token =
        (await context.cookies()).find((cookie) => cookie.name === "better-auth.session_token")
          ?.value ?? "";
      expect(token.length).toBeGreaterThan(20);
      await context.clearCookies();
      for (const credentials of [second, third, common]) {
        await submit(credentials);
        await page.waitForTimeout(1_500);
      }
      await page.request.post("/register", {
        headers: { "next-action": "0".repeat(42), "content-type": "text/plain;charset=UTF-8" },
        data: "[]",
        failOnStatusCode: false,
      });
      const log = output();
      info.annotations.push({ type: "server-output-bytes", description: String(log.length) });
      const forbidden = [
        first.password,
        first.email,
        first.email.split("@")[0] ?? "?",
        first.username,
        second.username,
        second.password,
        third.email,
        common.email,
        decodeURIComponent(token).split(".")[0] ?? "?",
        token,
        E2E_AUTH_SECRET,
        E2E_RATE_LIMIT_SECRET,
        "$argon2",
      ];
      for (const value of forbidden)
        expect(log.includes(value), `server output contains ${value.slice(0, 6)}...`).toBe(false);
      await context.close();
    } finally {
      child.kill();
    }
  });
});
