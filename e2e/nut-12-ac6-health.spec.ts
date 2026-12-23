import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer, type Server, type Socket } from "node:net";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { E2E_AUTH_SECRET, E2E_RATE_LIMIT_SECRET } from "../playwright.config";
import { Prisma } from "../src/generated/prisma/client";
import {
  ROOT,
  SENTINEL,
  adminUrl,
  connect,
  createMigratedDatabase,
  type TestDatabase,
} from "../tests/acceptance/nut-12/helpers";

// AC-6 against the built app (QA design AC6-02, 06, 08, 09, 11..14, SEC-05). The shared server from
// playwright.config.ts covers the public contract; the outage cases start their own `next start`
// on a free port, pointed at a QA-owned database that the test drops, recreates and disconnects.
// The shared QA container is never stopped, and no other project's database is touched.

const BODY_DOWN = { status: "error", db: "down" };

test.describe("AC-6 public contract on the shared server", () => {
  test.skip(({ browserName }) => browserName !== "chromium");

  test("AC6-11 / AC6-13 is public, cookie-free, uncached, and carries the security headers (no nonce header)", async ({
    request,
  }) => {
    const response = await request.get("/api/health");
    const headers = response.headers();
    expect(response.status()).toBe(200);
    expect(headers["set-cookie"]).toBeUndefined();
    expect(headers["cache-control"]).toBe("no-store");
    expect(headers["content-security-policy"]).toBeDefined();
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["x-nonce"]).toBeUndefined();
  });

  test("AC6-12 HEAD answers like GET without a body; other methods are refused; the query string is never reflected", async ({
    request,
  }) => {
    const head = await request.head("/api/health");
    expect(head.status()).toBe(200);
    expect(await head.text()).toBe("");

    for (const method of ["post", "put", "delete", "patch"] as const) {
      const response = await request[method]("/api/health");
      expect(response.status(), method).toBe(405);
      expect(await response.text(), method).not.toContain(SENTINEL);
    }

    const probe = `<script>${SENTINEL}</script>`;
    const withQuery = await request.get(`/api/health?x=${encodeURIComponent(probe)}`);
    expect(withQuery.status()).toBe(200);
    expect(await withQuery.json()).toEqual({ status: "ok", db: "ok" });

    const html = await request.get("/api/health", { headers: { accept: "text/html" } });
    expect(html.headers()["content-type"]).toContain("application/json");
  });

  test("AC6-06 the route is not prerendered at build time", () => {
    const manifest = readFileSync(resolve(ROOT, ".next", "prerender-manifest.json"), "utf8");
    expect(manifest).not.toContain("/api/health");
    expect(existsSync(resolve(ROOT, ".next", "server", "app", "api", "health.body"))).toBe(false);
  });

  test("AC6-14 / AC6-10 100 sequential and 30 parallel calls all answer 200 with the identical body", async ({
    request,
  }) => {
    const times: number[] = [];
    for (let index = 0; index < 100; index += 1) {
      const started = performance.now();
      const response = await request.get("/api/health");
      times.push(performance.now() - started);
      expect(response.status()).toBe(200);
      expect(await response.text()).toBe('{"status":"ok","db":"ok"}');
    }
    times.sort((a, b) => a - b);
    console.info(
      `AC6-14 /api/health p50=${(times[49] ?? 0).toFixed(1)} ms p95=${(times[94] ?? 0).toFixed(1)} ms max=${(times[99] ?? 0).toFixed(1)} ms`,
    );

    const burst = await Promise.all(Array.from({ length: 30 }, () => request.get("/api/health")));
    expect(burst.map((response) => response.status())).toEqual(
      Array.from({ length: 30 }, () => 200),
    );
  });
});

test.describe("PRF-01 public contract of GET /api/live on the shared server", () => {
  test.skip(({ browserName }) => browserName !== "chromium");

  test("LIVE-01 HEAD answers without a body, other methods are refused, the query string is never reflected", async ({
    request,
  }) => {
    const head = await request.head("/api/live");
    expect(head.status()).toBe(200);
    expect(await head.text()).toBe("");

    for (const method of ["post", "put", "delete", "patch"] as const) {
      const response = await request[method]("/api/live");
      expect(response.status(), method).toBe(405);
      expect(await response.text(), method).not.toContain(SENTINEL);
    }

    const probe = `<script>${SENTINEL}</script>`;
    const withQuery = await request.get(`/api/live?x=${encodeURIComponent(probe)}`);
    expect(withQuery.status()).toBe(200);
    expect(await withQuery.text()).toBe('{"status":"ok"}');
  });

  test("LIVE-02 is evaluated per request: not prerendered, no-store, security headers, no nonce header", async ({
    request,
  }) => {
    const manifest = readFileSync(resolve(ROOT, ".next", "prerender-manifest.json"), "utf8");
    expect(manifest).not.toContain("/api/live");
    expect(existsSync(resolve(ROOT, ".next", "server", "app", "api", "live.body"))).toBe(false);

    const headers = (await request.get("/api/live")).headers();
    expect(headers["cache-control"]).toBe("no-store");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["x-nonce"]).toBeUndefined();
  });

  test("LIVE-03 30 parallel calls all answer 200 with the identical body", async ({ request }) => {
    const burst = await Promise.all(Array.from({ length: 30 }, () => request.get("/api/live")));
    expect(burst.map((response) => response.status())).toEqual(
      Array.from({ length: 30 }, () => 200),
    );
    expect(new Set(await Promise.all(burst.map((response) => response.text())))).toEqual(
      new Set(['{"status":"ok"}']),
    );
  });
});

/** A free TCP port on loopback. */
async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  const port = typeof address === "object" && address !== null ? address.port : 0;
  await new Promise<void>((done) => {
    server.close(() => {
      done();
    });
  });
  return port;
}

interface App {
  readonly base: string;
  readonly child: ChildProcess;
  readonly log: () => string;
  stop(): Promise<void>;
}

/** `next start` of the existing production build, pointed at one database URL. */
async function startApp(databaseUrl: string): Promise<App> {
  const port = await freePort();
  let output = "";
  const child = spawn(
    process.execPath,
    [resolve(ROOT, "node_modules", "next", "dist", "bin", "next"), "start", "--port", String(port)],
    {
      cwd: ROOT,
      env: {
        ...process.env,
        APP_ENV: "ci",
        EMAIL_TRANSPORT: "outbox",
        DATABASE_URL: databaseUrl,
        DATABASE_URL_UNPOOLED: databaseUrl,
        BETTER_AUTH_SECRET: process.env["BETTER_AUTH_SECRET"] ?? E2E_AUTH_SECRET,
        RATE_LIMIT_HMAC_SECRET: process.env["RATE_LIMIT_HMAC_SECRET"] ?? E2E_RATE_LIMIT_SECRET,
        PORT: String(port),
      },
    },
  );
  child.stdout.on("data", (chunk: Buffer) => (output += chunk.toString()));
  child.stderr.on("data", (chunk: Buffer) => (output += chunk.toString()));
  const base = `http://127.0.0.1:${String(port)}`;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`next start exited early: ${output}`);
    try {
      await fetch(`${base}/`, { signal: AbortSignal.timeout(1_000) });
      break;
    } catch {
      await new Promise((done) => setTimeout(done, 500));
    }
  }
  return {
    base,
    child,
    log: () => output,
    async stop() {
      if (child.exitCode === null) {
        child.kill();
        await new Promise<void>((done) =>
          child.once("exit", () => {
            done();
          }),
        );
      }
    },
  };
}

async function health(app: App): Promise<{ status: number; body: unknown; ms: number }> {
  const started = performance.now();
  const response = await fetch(`${app.base}/api/health`, { signal: AbortSignal.timeout(15_000) });
  return { status: response.status, body: await response.json(), ms: performance.now() - started };
}

test.describe("AC-6 outage and recovery on a private app instance", () => {
  test.describe.configure({ mode: "serial", timeout: 180_000 });
  test.skip(({ browserName }) => browserName !== "chromium");

  // Undefined outside Chromium (the describe skips, so beforeAll never ran) or when beforeAll failed
  // half way: afterAll must still tear down whatever exists without a TypeError (GitHub issue #42).
  let startedDatabase: TestDatabase | undefined;
  let startedApp: App | undefined;
  let password: string;

  /** The started database and app; a test only runs after beforeAll succeeded. */
  function requireRunningInstance(): { database: TestDatabase; app: App } {
    if (startedDatabase === undefined || startedApp === undefined)
      throw new Error("beforeAll did not complete");
    return { database: startedDatabase, app: startedApp };
  }

  test.beforeAll(async () => {
    startedDatabase = await createMigratedDatabase();
    password = new URL(adminUrl()).password;
    startedApp = await startApp(startedDatabase.url);
  });
  test.afterAll(async () => {
    try {
      await startedApp?.stop();
    } finally {
      await startedDatabase?.drop();
    }
  });

  test("AC6-01 starts healthy: 200 { status: ok, db: ok }", async () => {
    const { app } = requireRunningInstance();
    expect(await health(app)).toMatchObject({ status: 200, body: { status: "ok", db: "ok" } });
  });

  test("AC6-09 idle sessions closed by the server (Neon-style) are survived: 200, or one 503 then 200, process alive", async () => {
    const { app, database } = requireRunningInstance();
    const admin = connect(adminUrl());
    try {
      await admin.$executeRaw(
        Prisma.sql`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = ${database.name}`,
      );
    } finally {
      await admin.$disconnect();
    }
    const first = await health(app);
    const second = first.status === 200 ? first : await health(app);
    expect(second.status).toBe(200);
    expect(app.child.exitCode).toBeNull();
  });

  test("AC6-02 / AC6-08 a database that disappears gives 503 with the fixed body; once back, 200 within two calls; process never dies", async () => {
    const { app, database } = requireRunningInstance();
    const admin = connect(adminUrl());
    try {
      await admin.$executeRaw(
        Prisma.sql`DROP DATABASE ${Prisma.raw(`"${database.name}"`)} WITH (FORCE)`,
      );
      const down = await health(app);
      expect(down).toMatchObject({ status: 503, body: BODY_DOWN });
      expect(app.child.exitCode).toBeNull();

      // PRF-01: the database-free route a monitor polls stays up while the deep check is down.
      const live = await fetch(`${app.base}/api/live`, { signal: AbortSignal.timeout(5_000) });
      expect(live.status).toBe(200);
      expect(await live.json()).toEqual({ status: "ok" });

      await admin.$executeRaw(Prisma.sql`CREATE DATABASE ${Prisma.raw(`"${database.name}"`)}`);
      const recovered = [await health(app)];
      if (recovered[0]?.status !== 200) recovered.push(await health(app));
      expect(recovered.at(-1)).toMatchObject({ status: 200, body: { status: "ok", db: "ok" } });
      expect(recovered.length).toBeLessThanOrEqual(2);
      expect(app.child.exitCode).toBeNull();
    } finally {
      await admin.$disconnect();
    }
  });

  test("AC6-05 the server log holds only the fixed event line, never a URL, password or error detail", () => {
    const { app } = requireRunningInstance();
    const log = app.log();
    // NUT-116 (AC-1 (a)): the failure is one JSON line with a fixed event name, an allow-listed reason
    // and the request ID, written through `logError`; it replaces the old plain-text line.
    const lines = log
      .split("\n")
      .filter((line) => line.includes('"event":"health.db.failed"'))
      .map((line) => JSON.parse(line.slice(line.indexOf("{"))) as Record<string, unknown>);
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      expect(Object.keys(line).sort()).toEqual(["event", "level", "reason", "requestId"]);
      expect(line["level"]).toBe("error");
      expect(["timeout", "unreachable", "authentication", "error"]).toContain(line["reason"]);
      expect(line["requestId"]).toMatch(/^[A-Za-z0-9:_-]{8,128}$/);
    }
    expect(log).not.toContain("health: database check failed");
    for (const leak of [
      password,
      "postgresql://",
      "ECONNREFUSED",
      "3D000",
      "FATAL",
      "unhandledRejection",
      "uncaughtException",
    ]) {
      expect(log, `server log leaks "${leak}"`).not.toContain(leak);
    }
  });
});

test.describe("AC-6 unreachable and hanging databases on private app instances", () => {
  test.describe.configure({ mode: "serial", timeout: 120_000 });
  test.skip(({ browserName }) => browserName !== "chromium");

  test("AC6-02 closed port: 503 with the fixed body and nothing else", async () => {
    const app = await startApp(`postgresql://qa_user:${SENTINEL}@127.0.0.1:1/qa_db`);
    try {
      const result = await health(app);
      expect(result).toMatchObject({ status: 503, body: BODY_DOWN });
      expect(app.log()).not.toContain(SENTINEL);
    } finally {
      await app.stop();
    }
  });

  test("AC6-07 a database that accepts the connection and never answers is reported within the probe budget", async () => {
    const sockets = new Set<Socket>();
    const server: Server = createServer((socket) => {
      sockets.add(socket);
      socket.on("error", () => undefined);
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    const address = server.address();
    if (address === null || typeof address === "string") throw new Error("no listener address");
    const app = await startApp(`postgresql://qa_user:p@127.0.0.1:${String(address.port)}/hang`);
    try {
      const result = await health(app);
      expect(result).toMatchObject({ status: 503, body: BODY_DOWN });
      expect(result.ms).toBeLessThan(5_000);
      // And again: a stuck pool connection must not make the second call slower or different.
      expect((await health(app)).status).toBe(503);
    } finally {
      await app.stop();
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((done) => {
        server.close(() => {
          done();
        });
      });
    }
  });

  test("AC6-03 wrong credentials: 503, and the password never appears in the response or the server log", async () => {
    const database = await createMigratedDatabase();
    try {
      const url = new URL(database.url);
      url.password = SENTINEL;
      const app = await startApp(url.toString());
      try {
        const result = await health(app);
        expect(result).toMatchObject({ status: 503, body: BODY_DOWN });
        expect(JSON.stringify(result.body)).not.toContain(SENTINEL);
        expect(app.log()).not.toContain(SENTINEL);
      } finally {
        await app.stop();
      }
    } finally {
      await database.drop();
    }
  });
});
