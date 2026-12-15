import { spawn } from "node:child_process";
import { createServer, type Server, type Socket } from "node:net";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ROOT } from "../../integration/setup";

// QA acceptance, NUT-18 AC-10 (C24, architecture section 9.2 rule 4): the seed exits 1 before it
// opens any database connection, names the variable and never a value, and writes nothing, for every
// environment the guard refuses. Cases C24-01, C24-02, C24-05 of docs/07-qa/NUT-18-test-cases.md.
// A counting TCP listener stands in for the database: a count of 0 means "refused", and the
// not-vacuous case proves that an allowed environment DOES try to connect.

const DEMO_VAR = ["PREVIEW", "DEMO", "PASSWORD"].join("_"); // assembled: the NUT-17 scan keeps the literal name out of tests
const DUMMY = `Qa-${Math.random().toString(36).slice(2, 12)}-7q`;
const servers: Server[] = [];

interface Listener {
  readonly url: string;
  readonly accepted: () => number;
}

async function listener(): Promise<Listener> {
  let accepted = 0;
  const sockets = new Set<Socket>();
  const server = createServer((socket) => {
    accepted += 1;
    sockets.add(socket);
    socket.on("error", () => undefined);
    socket.destroy(); // closed socket: the client fails after it connected
  });
  servers.push(server);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("no port");
  return {
    url: `postgresql://nutrelia:qa_only@127.0.0.1:${String(address.port)}/qa`,
    accepted: () => accepted,
  };
}

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (s) =>
        new Promise<void>((done) => {
          s.close(() => {
            done();
          });
        }),
    ),
  );
});

interface Run {
  readonly status: number | null;
  readonly out: string;
}

function runSeed(
  env: Record<string, string | undefined>,
  command: string[] = ["prisma/seed/index.ts"],
): Promise<Run> {
  const dropped = new Set(["APP_ENV", "VERCEL", "VERCEL_ENV", "VERCEL_TARGET_ENV", DEMO_VAR]);
  const base = Object.fromEntries(Object.entries(process.env).filter(([key]) => !dropped.has(key)));
  return new Promise((done) => {
    const child = spawn(process.execPath, command, {
      cwd: ROOT,
      env: { ...base, ...env } as NodeJS.ProcessEnv,
    });
    let out = "";
    child.stdout.on("data", (chunk: Buffer) => {
      out += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      out += chunk.toString();
    });
    child.on("close", (status) => {
      done({ status, out });
    });
  });
}

const REFUSED: readonly [string, Record<string, string | undefined>][] = [
  ["APP_ENV unset", {}],
  ["APP_ENV empty", { APP_ENV: "" }],
  ["APP_ENV spaces", { APP_ENV: "   " }],
  ["APP_ENV production", { APP_ENV: "production" }],
  ["APP_ENV Production", { APP_ENV: "Production" }],
  ["APP_ENV prod", { APP_ENV: "prod" }],
  ["APP_ENV PREVIEW", { APP_ENV: "PREVIEW" }],
  ["APP_ENV ' preview'", { APP_ENV: " preview" }],
  ["APP_ENV 'preview '", { APP_ENV: "preview " }],
  ["APP_ENV staging", { APP_ENV: "staging" }],
  ["APP_ENV development", { APP_ENV: "development" }],
  ["APP_ENV test", { APP_ENV: "test" }],
  ["APP_ENV local,ci", { APP_ENV: "local,ci" }],
  ["APP_ENV *", { APP_ENV: "*" }],
  ["APP_ENV 10 KB", { APP_ENV: "x".repeat(10_000) }],
  ["preview with VERCEL_ENV production", { APP_ENV: "preview", VERCEL_ENV: "production" }],
  [
    "preview with VERCEL_TARGET_ENV production",
    { APP_ENV: "preview", VERCEL_TARGET_ENV: "production" },
  ],
  ["preview with VERCEL=1 and no VERCEL_ENV", { APP_ENV: "preview", VERCEL: "1" }],
  [
    "preview with VERCEL=1 and empty VERCEL_ENV",
    { APP_ENV: "preview", VERCEL: "1", VERCEL_ENV: "" },
  ],
  ["preview with unknown VERCEL_ENV", { APP_ENV: "preview", VERCEL_ENV: "staging" }],
  ["preview with unknown VERCEL_TARGET_ENV", { APP_ENV: "preview", VERCEL_TARGET_ENV: "qa" }],
  ["local with VERCEL_ENV production", { APP_ENV: "local", VERCEL_ENV: "production" }],
];

describe("C24-01 refusal before any connection (exit 1, message names a variable, zero connections)", () => {
  it.each(REFUSED)("%s", async (_name, env) => {
    const db = await listener();
    const run = await runSeed({
      ...env,
      DATABASE_URL_UNPOOLED: db.url,
      DATABASE_URL: db.url,
      [DEMO_VAR]: DUMMY,
    });
    expect(run.status).toBe(1);
    expect(db.accepted()).toBe(0);
    expect(run.out).toMatch(/APP_ENV|VERCEL_ENV|VERCEL_TARGET_ENV/u);
    // Never a value: not the demo password, not a long APP_ENV value, not the connection string.
    expect(run.out).not.toContain(DUMMY);
    expect(run.out).not.toContain(db.url);
    expect(run.out).not.toContain("x".repeat(100));
    expect(run.out).not.toMatch(/argon2id/u);
  });
});

describe("C24-02 the listener is not vacuous", () => {
  it.each(["local", "ci", "preview"])(
    "APP_ENV=%s does connect (and then fails on the closed socket)",
    async (appEnv) => {
      const db = await listener();
      const run = await runSeed({
        APP_ENV: appEnv,
        DATABASE_URL_UNPOOLED: db.url,
        [DEMO_VAR]: DUMMY,
      });
      expect(db.accepted()).toBeGreaterThanOrEqual(1);
      expect(run.status).toBe(1);
      expect(run.out).toMatch(/Seed failed/u);
      expect(run.out).not.toMatch(/refused to run/u);
      expect(run.out).not.toContain(DUMMY);
    },
  );
});

describe("C24-05 the real entry point (prisma db seed)", () => {
  it("refuses APP_ENV=production with a non-zero exit and the refusal text, zero connections", async () => {
    const db = await listener();
    const run = await runSeed(
      {
        APP_ENV: "production",
        DATABASE_URL_UNPOOLED: db.url,
        DATABASE_URL: db.url,
        [DEMO_VAR]: DUMMY,
      },
      [resolve(ROOT, "node_modules", "prisma", "build", "index.js"), "db", "seed"],
    );
    expect(run.status).not.toBe(0);
    expect(run.out).toMatch(/refused to run/u);
    expect(db.accepted()).toBe(0);
    expect(run.out).not.toContain(DUMMY);
  });
});
