import { spawn, type ChildProcess } from "node:child_process";
import config from "../../playwright.config";

// A second `next start` from the same build with a different environment (NUT-15 QA: preview
// banner, server time zone). Used by the QA specs of NUT-15; one server per spec file.

const BOOT_TIMEOUT_MS = 90_000;

/** The environment the main web server gets from playwright.config.ts (one source for the URLs). */
function mainServerEnv(): Record<string, string> {
  const server = Array.isArray(config.webServer) ? config.webServer[0] : config.webServer;
  const env: Record<string, string> = {};
  for (const [name, value] of Object.entries(server?.env ?? {})) env[name] = value;
  return env;
}

export interface VariantServer {
  readonly origin: string;
  stop: () => void;
}

export async function startVariantServer(
  port: string,
  overrides: Record<string, string>,
): Promise<VariantServer> {
  const child: ChildProcess = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "--port", port],
    { env: { ...process.env, ...mainServerEnv(), ...overrides }, stdio: "ignore" },
  );
  const origin = `http://localhost:${port}`;
  const deadline = Date.now() + BOOT_TIMEOUT_MS;
  for (;;) {
    try {
      if ((await fetch(`${origin}/api/live`)).ok) break;
    } catch {
      // not up yet
    }
    if (Date.now() > deadline) {
      child.kill();
      throw new Error(`the variant server on ${port} did not start in time`);
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return { origin, stop: () => child.kill() };
}
