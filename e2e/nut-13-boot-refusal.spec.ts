import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { bootUntilExit, startServer, type ServerEnv } from "./support/next-server";

// NUT-13 AC-7 and AC-9: a real `next start` with an incomplete environment exits with code 1,
// names the variable on stderr and never prints a value, so no page (including `/dev/outbox`) is
// served. Needs `npm run build` first. A server process, not a page: Chromium project only.
test.skip(({ browserName }) => browserName !== "chromium");
// One port, so the cases run one after the other.
test.describe.configure({ mode: "serial" });

const PORT = 3202;
const SENTINEL = "SENTINEL_VALUE_b81d";
const RESEND: ServerEnv = {
  EMAIL_TRANSPORT: "resend",
  RESEND_API_KEY: `FAKE_KEY_${SENTINEL}`,
  EMAIL_FROM: "Nutrelia <noreply@example.test>",
};

test.beforeAll(() => {
  // Next.js reads these files on `next start` and would fill the variable a case leaves unset.
  for (const name of [".env", ".env.local", ".env.production", ".env.production.local"]) {
    expect(existsSync(resolve(process.cwd(), name)), `${name} must not exist for this spec`).toBe(
      false,
    );
  }
});

const CASES: readonly { name: string; env: ServerEnv; expected: string }[] = [
  {
    name: "AC-9 APP_ENV unset (outbox)",
    env: { APP_ENV: undefined, EMAIL_TRANSPORT: "outbox" },
    expected: "APP_ENV (missing)",
  },
  {
    name: "AC-9 APP_ENV empty (resend)",
    env: { ...RESEND, APP_ENV: "" },
    expected: "APP_ENV (missing)",
  },
  {
    name: "AC-9 APP_ENV production",
    env: { APP_ENV: "production", EMAIL_TRANSPORT: "outbox" },
    expected: "APP_ENV (invalid)",
  },
  {
    name: "AC-9 APP_ENV Preview (wrong case)",
    env: { ...RESEND, APP_ENV: "Preview" },
    expected: "APP_ENV (invalid)",
  },
  {
    name: "AC-7 resend without RESEND_API_KEY",
    env: { ...RESEND, APP_ENV: "ci", RESEND_API_KEY: undefined },
    expected: "RESEND_API_KEY (missing)",
  },
  {
    name: "AC-7 resend without EMAIL_FROM",
    env: { ...RESEND, APP_ENV: "ci", EMAIL_FROM: undefined },
    expected: "EMAIL_FROM (missing)",
  },
  {
    name: "AC-7 resend with a blank EMAIL_FROM",
    env: { ...RESEND, APP_ENV: "ci", EMAIL_FROM: "   " },
    expected: "EMAIL_FROM (missing)",
  },
];

for (const { name, env, expected } of CASES) {
  test(`${name}: exits 1, names the variable, prints no value`, async () => {
    const result = await bootUntilExit(PORT, {
      ...env,
      DATABASE_URL: `postgresql://u:${SENTINEL}@localhost:1/db`,
    });
    expect(result.code).toBe(1);
    expect(result.stderr).toContain(expected);
    expect(result.stdout + result.stderr).not.toContain(SENTINEL);
  });
}

test("AC-7 outbox boots without the Resend variables", async () => {
  // The positive twin: the refusals above are about the settings, not about this environment.
  const server = await startServer(PORT, {
    APP_ENV: "ci",
    EMAIL_TRANSPORT: "outbox",
    RESEND_API_KEY: undefined,
    EMAIL_FROM: undefined,
  });
  try {
    // `/register`, not `/`: since NUT-17 a guest on `/` is sent to /login, which is a 404 until NUT-18.
    expect((await fetch(`${server.baseURL}/register`)).status).toBe(200);
  } finally {
    await server.stop();
  }
});
