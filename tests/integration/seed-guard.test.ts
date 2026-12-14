import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer, type Server, type Socket } from "node:net";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { DEMO_PASSWORD_VARIABLE } from "../../prisma/seed/demo-accounts";
import { assertSeedAllowed } from "../../prisma/seed/guard";
import { ROOT } from "./setup";

// NUT-18 AC-10 (architecture section 9.2 rule 4, gate condition C24): the seed refuses to start
// where it is not meant to, before it opens any database connection, so no demo account is created
// where the guard fails. Next to the seed-twice test (tests/integration/seed.test.ts).

// The name comes from the seed, so the NUT-17 scan covers this file like any other (QLT-01).
const PASSWORD_VARIABLE = DEMO_PASSWORD_VARIABLE;
/** A generated value for the tests (long enough for the seed's rule); never a real password. */
const DUMMY_PASSWORD = `Tst-${randomBytes(9).toString("hex")}`;

describe("assertSeedAllowed (AC-10)", () => {
  it.each(["local", "ci", "preview"])("allows APP_ENV=%s", (appEnv) => {
    expect(assertSeedAllowed({ APP_ENV: appEnv })).toEqual({ allowed: true, appEnv });
  });

  it.each([
    ["unset", undefined],
    ["empty", ""],
    ["spaces", "   "],
    ["production", "production"],
    ["Production", "Production"],
    ["prod", "prod"],
    ["upper-case Preview", "PREVIEW"],
    ["a leading space", " preview"],
    ["a trailing space", "preview "],
    ["staging", "staging"],
    ["development", "development"],
    ["test", "test"],
    ["a list", "local,ci"],
    ["a wildcard", "*"],
    ["a 10 KB value", "x".repeat(10_240)],
  ])("refuses APP_ENV %s, names the variable and never echoes the value", (_name, appEnv) => {
    const result = assertSeedAllowed(appEnv === undefined ? {} : { APP_ENV: appEnv });
    expect(result.allowed).toBe(false);
    if (result.allowed) return;
    expect(result.message).toContain("APP_ENV");
    // A value that only wraps an allowed word in spaces cannot be told apart from the message's own
    // list of allowed values, so only the other values are checked for an echo.
    if (
      appEnv !== undefined &&
      !["", "local", "ci", "preview"].includes(appEnv.trim().toLowerCase())
    ) {
      expect(result.message).not.toContain(appEnv);
    }
  });

  it.each([
    ["VERCEL_ENV is production", { VERCEL_ENV: "production" }],
    ["VERCEL_ENV is Production", { VERCEL_ENV: "Production" }],
    ["VERCEL_ENV is unknown", { VERCEL_ENV: "staging" }],
    ["VERCEL_TARGET_ENV is production", { VERCEL_TARGET_ENV: "production" }],
    ["VERCEL_TARGET_ENV is unknown", { VERCEL_TARGET_ENV: "qa" }],
    ["VERCEL=1 and VERCEL_ENV is empty", { VERCEL: "1", VERCEL_ENV: "" }],
  ])("refuses a preview APP_ENV when %s (the guard of vercel-build)", (_name, extra) => {
    const result = assertSeedAllowed({ APP_ENV: "preview", ...extra });
    expect(result.allowed).toBe(false);
    if (result.allowed) return;
    expect(result.message).toMatch(/VERCEL/);
  });

  it("allows a preview or development Vercel build", () => {
    expect(
      assertSeedAllowed({ APP_ENV: "preview", VERCEL: "1", VERCEL_ENV: "preview" }).allowed,
    ).toBe(true);
    expect(assertSeedAllowed({ APP_ENV: "local", VERCEL_ENV: "development" }).allowed).toBe(true);
  });

  it("uses the guard of vercel-build and the allow-list of the env schema, not a copy (C24-03)", () => {
    const guard = readFileSync(resolve(ROOT, "prisma/seed/guard.ts"), "utf8");
    expect(guard).toMatch(/import \{ decideBuild \} from "\.\.\/\.\.\/scripts\/vercel-build\.ts"/);
    expect(guard).toMatch(/APP_ENVS/);
    expect(guard).not.toMatch(/["']production["']|VERCEL_ENV\s*===|VERCEL_TARGET_ENV\s*===/);
  });

  it("is called first in main(): before the connection string is read and before any client is built (C24-04)", () => {
    const index = readFileSync(resolve(ROOT, "prisma/seed/index.ts"), "utf8");
    const main = index.slice(index.indexOf("async function main"));
    const guardAt = main.indexOf("assertSeedAllowed(");
    expect(guardAt).toBeGreaterThan(-1);
    expect(guardAt).toBeLessThan(main.indexOf("DATABASE_URL_UNPOOLED"));
    expect(guardAt).toBeLessThan(main.indexOf("new PrismaClient"));
    expect(guardAt).toBeLessThan(main.indexOf("new PrismaPg"));
    expect(index).toMatch(/import\.meta\.main/);
  });
});

interface Listener {
  readonly port: number;
  connections(): number;
  close(): Promise<void>;
}

let open: Server | undefined;

/** A TCP listener that counts connections and drops each one at once (so a connecting seed fails fast). */
async function listen(): Promise<Listener> {
  let accepted = 0;
  const server = createServer((socket: Socket) => {
    accepted += 1;
    socket.destroy();
  });
  open = server;
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("no listener address");
  return {
    port: address.port,
    connections: () => accepted,
    close: () =>
      new Promise<void>((done) => {
        server.close(() => {
          done();
        });
      }),
  };
}

afterEach(async () => {
  await new Promise<void>((done) => {
    if (open === undefined) {
      done();
      return;
    }
    open.close(() => {
      done();
    });
  });
  open = undefined;
});

interface Run {
  readonly status: number | null;
  readonly output: string;
}

/** Runs `node prisma/seed/index.ts` with exactly this environment (no APP_ENV unless given). */
function runSeedWith(env: Readonly<Record<string, string>>): Promise<Run> {
  return new Promise((done) => {
    const base: NodeJS.ProcessEnv = { NODE_ENV: "test" };
    for (const name of ["PATH", "Path", "SystemRoot", "TEMP", "TMP"]) {
      const value = process.env[name];
      if (value !== undefined) base[name] = value;
    }
    const child = spawn(process.execPath, ["prisma/seed/index.ts"], {
      cwd: ROOT,
      env: { ...base, ...env },
    });
    let output = "";
    child.stdout.on("data", (chunk: Buffer) => {
      output += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      output += chunk.toString();
    });
    child.on("close", (status) => {
      done({ status, output });
    });
  });
}

describe("the seed as a process (AC-10, C24-01, C24-02)", () => {
  const refused: readonly (readonly [string, Record<string, string>])[] = [
    ["APP_ENV unset", {}],
    ["APP_ENV empty", { APP_ENV: "" }],
    ["APP_ENV production", { APP_ENV: "production" }],
    ["APP_ENV Production", { APP_ENV: "Production" }],
    ["APP_ENV PREVIEW", { APP_ENV: "PREVIEW" }],
    ["APP_ENV with a trailing space", { APP_ENV: "preview " }],
    ["APP_ENV staging", { APP_ENV: "staging" }],
    ["APP_ENV a list", { APP_ENV: "local,ci" }],
    ["preview with VERCEL_ENV=production", { APP_ENV: "preview", VERCEL_ENV: "production" }],
    [
      "preview with VERCEL_TARGET_ENV=production",
      { APP_ENV: "preview", VERCEL_TARGET_ENV: "production" },
    ],
    ["preview with VERCEL=1 and no VERCEL_ENV", { APP_ENV: "preview", VERCEL: "1" }],
  ];

  it.each(refused)("exits 1, names the problem and opens no connection: %s", async (_name, env) => {
    const listener = await listen();
    const run = await runSeedWith({
      ...env,
      DATABASE_URL_UNPOOLED: `postgresql://nutrelia:${DUMMY_PASSWORD}@127.0.0.1:${String(listener.port)}/nutrelia`,
      [PASSWORD_VARIABLE]: DUMMY_PASSWORD,
    });
    // Let any connection that was started be counted before looking.
    await new Promise((done) => setTimeout(done, 300));
    expect(run.status).toBe(1);
    expect(run.output).toMatch(/APP_ENV|VERCEL/);
    expect(run.output).toContain("Seed refused");
    expect(run.output).not.toContain(DUMMY_PASSWORD);
    expect(run.output).not.toContain("Seed finished");
    expect(listener.connections()).toBe(0);
    await listener.close();
  });

  it.each(["local", "ci", "preview"])(
    "is not vacuous: with APP_ENV=%s it does connect, and then fails on the dropped connection",
    async (appEnv) => {
      const listener = await listen();
      const run = await runSeedWith({
        APP_ENV: appEnv,
        DATABASE_URL_UNPOOLED: `postgresql://nutrelia:${DUMMY_PASSWORD}@127.0.0.1:${String(listener.port)}/nutrelia`,
        [PASSWORD_VARIABLE]: DUMMY_PASSWORD,
      });
      await new Promise((done) => setTimeout(done, 300));
      expect(listener.connections()).toBeGreaterThanOrEqual(1);
      expect(run.status).toBe(1);
      expect(run.output).toContain("Seed failed");
      expect(run.output).not.toContain("Seed refused");
      expect(run.output).not.toContain(DUMMY_PASSWORD);
      await listener.close();
    },
  );
});
