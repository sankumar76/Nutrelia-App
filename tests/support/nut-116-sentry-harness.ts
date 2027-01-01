import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { vi } from "vitest";
import { ROOT, asArray, asRecord } from "./files";
import { TEST_AUTH_SECRET, TEST_RATE_LIMIT_SECRET } from "./auth-secret";
import {
  PLACEHOLDER_AUTH as AUTH,
  PLACEHOLDER_COOKIE as COOKIE,
  PLACEHOLDER_DOB as DOB,
  PLACEHOLDER_EMAIL as EMAIL,
  PLACEHOLDER_HANDLE as HANDLE,
  PLACEHOLDER_IP as IP,
  PLACEHOLDER_PASSWORD as PASSWORD,
} from "./nut-116-placeholders";

// Shared by the NUT-116 QA specs that run the real Sentry SDK with a stub transport. The recorder
// lives on `globalThis` because `vi.resetModules()` gives a spec a new copy of every module, and the
// mock factory, the spec and this file must all see one list of envelopes. The SDK runs `setupOnce`
// of each integration once per PROCESS, so a spec that depends on what the first `init` of a process
// sets up (release-health sessions, HTTP request tracking) is a file of its own.

interface Recorder {
  envelopes: unknown[];
  optionsSeen: unknown[];
}

const KEY = Symbol.for("nut-116.qa.recorder");
function holder(): Record<symbol, Recorder | undefined> {
  return globalThis;
}

export function recorder(): Recorder {
  const existing = holder()[KEY];
  if (existing) return existing;
  const created: Recorder = { envelopes: [], optionsSeen: [] };
  holder()[KEY] = created;
  return created;
}

/** The `init` that the `vi.mock("@sentry/nextjs")` factories install: the real one plus a stub transport. */
export function initWithStubTransport<Options extends object>(
  actualInit: (options: Options) => unknown,
): (options: Options) => unknown {
  return (options) => {
    recorder().optionsSeen.push(options);
    return actualInit({
      ...options,
      transport: () => ({
        send: (envelope: unknown) => {
          recorder().envelopes.push(envelope);
          return Promise.resolve({ statusCode: 200 });
        },
        flush: () => Promise.resolve(true),
      }),
    });
  };
}

/** The names the SDK reads to guess a release, read from the installed SDK so a new one is never missed. */
export function sdkReleaseVariables(): string[] {
  const source = readFileSync(
    resolve(ROOT, "node_modules/@sentry/core/build/cjs/server.js"),
    "utf8",
  );
  const block = /const COMMIT_ENV_VARS = \[([\s\S]*?)\];/.exec(source)?.[1] ?? "";
  return [...block.matchAll(/"([A-Z0-9_]+)"/g)].map((match) => match[1] ?? "");
}

/** A valid environment, every release variable cleared, then `release` set. */
export function setEnvironment(release: Readonly<Record<string, string>>): void {
  vi.stubEnv("APP_ENV", "ci");
  vi.stubEnv("EMAIL_TRANSPORT", "outbox");
  vi.stubEnv("DATABASE_URL", "postgresql://user:password@localhost:5432/app");
  vi.stubEnv("DATABASE_URL_UNPOOLED", "postgresql://user:password@localhost:5432/app");
  vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
  vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
  vi.stubEnv("NEXT_RUNTIME", "nodejs");
  for (const name of sdkReleaseVariables()) vi.stubEnv(name, "");
  for (const [name, value] of Object.entries(release)) vi.stubEnv(name, value);
}

export interface Item {
  readonly type: string;
  readonly payload: Record<string, unknown>;
}

/** Every item of every recorded envelope, as sent (JSON drops the `undefined` keys the SDK lists). */
export function items(): Item[] {
  return recorder().envelopes.flatMap((envelope) =>
    asArray(asArray(envelope)[1]).map((item) => {
      const [header, payload] = asArray(item);
      const type = asRecord(header)["type"];
      if (typeof type !== "string") throw new Error("an envelope item has no type");
      return { type, payload: asRecord(JSON.parse(JSON.stringify(payload))) };
    }),
  );
}

export function hostileError(): Error {
  const cause = new Error(`Invalid invocation for ${EMAIL} dob ${DOB}`);
  const error = new Error(`Unique constraint failed on (email) = ${EMAIL}; password ${PASSWORD}`, {
    cause,
  });
  error.name = "PrismaClientKnownRequestError";
  return Object.assign(error, { email: EMAIL, meta: { target: EMAIL }, code: "P2002" });
}

interface SentryLike {
  captureException(error: unknown): unknown;
  captureMessage(message: string): unknown;
  flush(timeout: number): Promise<boolean>;
}

/** Sends hostile failures the way Next.js does (`onRequestError`) and directly; then drains the stub. */
export async function reportHostileFailures(sentry: SentryLike): Promise<void> {
  vi.resetModules();
  const { onRequestError } = await import("@/instrumentation");
  await onRequestError(
    hostileError(),
    {
      path: `/register?email=${encodeURIComponent(EMAIL)}&dob=${DOB}`,
      method: "POST",
      headers: { cookie: COOKIE, authorization: AUTH, "x-forwarded-for": IP },
    },
    { routerKind: "App Router", routePath: "/register", routeType: "action" },
  );
  sentry.captureException(hostileError());
  sentry.captureMessage(`message with ${EMAIL} and ${PASSWORD}`);
  sentry.captureException("a thrown string with " + EMAIL);
  sentry.captureException({ email: EMAIL, toString: () => PASSWORD });
  await sentry.flush(5000);
}

/** Serves two requests (one a 500) from a real `node:http` server while the SDK is initialised. */
export async function serveTwoRequests(sentry: {
  flush(timeout: number): Promise<boolean>;
}): Promise<void> {
  const server = createServer((request, response) => {
    response.statusCode = request.url?.includes("fail") === true ? 500 : 200;
    response.end("ok");
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const { port } = server.address() as AddressInfo;
  try {
    await fetch(`http://127.0.0.1:${String(port)}/ok?email=${EMAIL}`, {
      headers: { cookie: COOKIE, authorization: AUTH, "user-agent": `${HANDLE}/1.0` },
    });
    await fetch(`http://127.0.0.1:${String(port)}/fail?email=${EMAIL}`);
    await sentry.flush(5000);
  } finally {
    await new Promise<void>((done) => {
      server.close(() => {
        done();
      });
    });
  }
}
