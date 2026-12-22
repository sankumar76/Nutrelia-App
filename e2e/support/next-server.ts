import { spawn, type ChildProcess } from "node:child_process";
import { E2E_AUTH_SECRET, E2E_RATE_LIMIT_SECRET } from "../../playwright.config";
import { withPreviewDevKey } from "./dev-pages-key";
import { LOCAL_DATABASE_URL } from "./local-database";

// Extra `next start` processes for specs that need an environment other than the one in
// playwright.config.ts (a closed `/dev/outbox`, a refused boot). Needs `npm run build` first. No
// shell: the arguments are fixed and the environment is passed as an object, never on a command line.

const READY_TIMEOUT_MS = 60_000;
const EXIT_TIMEOUT_MS = 30_000;
const POLL_MS = 250;

/** Variables a spec may set; `undefined` removes the variable from the child's environment. */
export type ServerEnv = Readonly<Record<string, string | undefined>>;

export interface ServerOutput {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

/**
 * The environment for a child server: this process's environment with the app settings replaced.
 * `.env*` files are not read because Next.js never overrides a variable that is already set; an
 * unset one (`undefined`) could be filled from such a file, so specs that unset a variable first
 * check that no such file exists.
 */
export function serverEnv(overrides: ServerEnv): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: process.env["DATABASE_URL"] ?? LOCAL_DATABASE_URL,
    DATABASE_URL_UNPOOLED: process.env["DATABASE_URL_UNPOOLED"] ?? LOCAL_DATABASE_URL,
    // Required since STORY-02.01: a server without it refuses to boot. A spec that tests that
    // refusal passes `BETTER_AUTH_SECRET: undefined` (which removes it, below).
    BETTER_AUTH_SECRET: process.env["BETTER_AUTH_SECRET"] ?? E2E_AUTH_SECRET,
    RATE_LIMIT_HMAC_SECRET: process.env["RATE_LIMIT_HMAC_SECRET"] ?? E2E_RATE_LIMIT_SECRET,
  };
  // A preview server cannot boot without DEV_PAGES_KEY (NUT-98 AC-6): give it the labelled e2e key.
  for (const [name, value] of Object.entries(withPreviewDevKey(overrides))) {
    // An override of `undefined` removes the variable altogether.
    if (value === undefined) Reflect.deleteProperty(env, name);
    else Reflect.set(env, name, value);
  }
  return env;
}

function spawnNext(
  port: number,
  env: NodeJS.ProcessEnv,
): { child: ChildProcess; out: () => ServerOutput } {
  const child = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "--port", String(port)],
    { env, stdio: ["ignore", "pipe", "pipe"] },
  );
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk: Buffer) => (stdout += chunk.toString()));
  child.stderr.on("data", (chunk: Buffer) => (stderr += chunk.toString()));
  return { child, out: () => ({ code: child.exitCode, stdout, stderr }) };
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface RunningServer {
  readonly baseURL: string;
  stop(): Promise<void>;
}

/** Starts a server and resolves once `/api/live` answers; rejects if it exits or never answers. */
export async function startServer(port: number, overrides: ServerEnv): Promise<RunningServer> {
  const { child, out } = spawnNext(port, serverEnv(overrides));
  const baseURL = `http://localhost:${String(port)}`;
  const stop = async (): Promise<void> => {
    if (child.exitCode !== null) return;
    const exited = new Promise<void>((resolve) => {
      child.once("exit", () => {
        resolve();
      });
    });
    child.kill();
    await exited;
  };
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`server exited early: ${out().stderr}`);
    try {
      if ((await fetch(`${baseURL}/api/live`)).ok) return { baseURL, stop };
    } catch {
      // Not listening yet.
    }
    await wait(POLL_MS);
  }
  await stop();
  throw new Error("server did not become ready in time");
}

/** Starts a server that must exit on its own (a refused boot) and returns how it ended. */
export function bootUntilExit(port: number, overrides: ServerEnv): Promise<ServerOutput> {
  const { child, out } = spawnNext(port, serverEnv(overrides));
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`next start was still running ${String(EXIT_TIMEOUT_MS)} ms after boot`));
    }, EXIT_TIMEOUT_MS);
    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("exit", () => {
      clearTimeout(timer);
      resolve(out());
    });
  });
}
