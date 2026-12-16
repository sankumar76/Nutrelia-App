import { spawn } from "node:child_process";
import { expect, test } from "@playwright/test";
import { E2E_AUTH_SECRET, E2E_RATE_LIMIT_SECRET } from "../playwright.config";

// AC-6 (QLT-01, QLT-02): a real `next start` with an invalid environment must exit with code 1 and
// name the variable on stderr, never its value. Needs `npm run build` first, like the other specs.
const SENTINEL = "SENTINEL_SECRET_7f3a9c";
const PORT = process.env["E2E_ENV_FAIL_PORT"] ?? "3199";
const EXIT_TIMEOUT_MS = 30_000;

interface BootResult {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

/** Starts the built server and resolves when it exits; fails the test if it stays up. */
function bootAndWaitForExit(env: NodeJS.ProcessEnv): Promise<BootResult> {
  return new Promise((resolve, reject) => {
    // No shell: the arguments are fixed and nothing from the environment reaches a command line.
    const child = spawn(
      process.execPath,
      ["node_modules/next/dist/bin/next", "start", "--port", PORT],
      { env, stdio: ["ignore", "pipe", "pipe"] },
    );
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => (stdout += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (stderr += chunk.toString()));

    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`next start was still running ${String(EXIT_TIMEOUT_MS)} ms after boot`));
    }, EXIT_TIMEOUT_MS);

    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
  });
}

test.describe("AC-6 fail fast on an invalid environment", () => {
  // A server process, not a page: run it once, not once per browser project.
  test.skip(({ browserName }) => browserName !== "chromium");

  test("next start exits 1, names the variable and never prints its value", async () => {
    // An explicit invalid value, not an unset one: a developer's .env.local could fill a gap.
    const result = await bootAndWaitForExit({
      ...process.env,
      APP_ENV: `prod-${SENTINEL}`,
      EMAIL_TRANSPORT: "outbox",
      BETTER_AUTH_SECRET: process.env["BETTER_AUTH_SECRET"] ?? E2E_AUTH_SECRET,
      RATE_LIMIT_HMAC_SECRET: process.env["RATE_LIMIT_HMAC_SECRET"] ?? E2E_RATE_LIMIT_SECRET,
    });

    expect(result.code).toBe(1);
    expect(result.stderr).toContain("APP_ENV (invalid)");
    expect(result.stdout).not.toContain(SENTINEL);
    expect(result.stderr).not.toContain(SENTINEL);
  });
});
