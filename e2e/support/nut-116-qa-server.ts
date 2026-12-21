import { spawn, type ChildProcess } from "node:child_process";
import { serverEnv, type ServerEnv } from "./next-server";

// A second `next start` from the same build for the NUT-116 QA specs. Unlike `startServer` in
// `next-server.ts` it keeps everything the server writes, because the specs read the log lines
// (request ID, event names, absence of personal data). Needs `npm run build` first. No shell.

const READY_TIMEOUT_MS = 60_000;
const POLL_MS = 100;

export interface LoggedServer {
  readonly baseURL: string;
  /** Milliseconds from spawn to the first answer of `/api/live`. */
  readonly bootMs: number;
  /** Everything written to stdout and stderr so far, one entry per line, in arrival order. */
  output(): string[];
  /** The lines that are JSON objects (the app's own structured log lines), parsed. */
  jsonLines(): Record<string, unknown>[];
  stop(): Promise<void>;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** The port for a scenario: a fixed base plus an offset, so no two scenarios of a run share one. */
export function qaPort(offset: number): number {
  return Number(process.env["E2E_QA116_PORT"] ?? "3416") + offset;
}

export async function startLoggedServer(port: number, overrides: ServerEnv): Promise<LoggedServer> {
  const started = Date.now();
  const child: ChildProcess = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "--port", String(port)],
    { env: serverEnv(overrides), stdio: ["ignore", "pipe", "pipe"] },
  );
  const chunks: string[] = [];
  let pending = "";
  const take = (chunk: Buffer): void => {
    pending += chunk.toString();
    const parts = pending.split(/\r?\n/);
    pending = parts.pop() ?? "";
    chunks.push(...parts);
  };
  child.stdout?.on("data", take);
  child.stderr?.on("data", take);

  const baseURL = `http://localhost:${String(port)}`;
  const stop = async (): Promise<void> => {
    if (child.exitCode !== null) return;
    const exited = new Promise<void>((resolve) =>
      child.once("exit", () => {
        resolve();
      }),
    );
    child.kill();
    await exited;
  };
  const output = (): string[] => (pending === "" ? [...chunks] : [...chunks, pending]);
  const jsonLines = (): Record<string, unknown>[] =>
    output().flatMap((line) => {
      if (!line.startsWith("{")) return [];
      try {
        const parsed: unknown = JSON.parse(line);
        return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
          ? [Object.assign({} as Record<string, unknown>, parsed)]
          : [];
      } catch {
        return [];
      }
    });

  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(
        `server exited early (code ${String(child.exitCode)}): ${output().join("\n")}`,
      );
    }
    try {
      if ((await fetch(`${baseURL}/api/live`)).ok) {
        return { baseURL, bootMs: Date.now() - started, output, jsonLines, stop };
      }
    } catch {
      // not listening yet
    }
    await wait(POLL_MS);
  }
  await stop();
  throw new Error("the server did not become ready in time");
}
