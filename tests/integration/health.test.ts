import { createServer, type Server, type Socket } from "node:net";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { TEST_AUTH_SECRET, TEST_RATE_LIMIT_SECRET } from "../support/auth-secret";
import { createMigratedDatabase, type TestDatabase } from "./setup";

// The route runs inside `withRequestContext` (NUT-116 AC-1 (a)), which reads the ID the proxy
// forwarded; a direct call has no request, so the headers are supplied here.
vi.mock("next/headers", () => ({
  headers: () => Promise.resolve(new Headers({ "x-request-id": "forwarded-request-0001" })),
}));

const SENTINEL = "SENTINEL_SECRET_7f3a9c";
const BODY_OK = { status: "ok", db: "ok" };
const BODY_DOWN = { status: "error", db: "down" };

interface HealthRoute {
  GET: () => Promise<Response>;
  dynamic: string;
}

// cast: globalThis has no typed slot for the singleton that src/server/db.ts keeps there.
type GlobalWithDb = typeof globalThis & { nutreliaDb?: { $disconnect(): Promise<void> } };

/** Fresh module graph with the given database URL, so `getEnv()` and the client are rebuilt. */
async function loadRoute(databaseUrl: string): Promise<HealthRoute> {
  vi.resetModules();
  vi.stubEnv("APP_ENV", "ci");
  vi.stubEnv("EMAIL_TRANSPORT", "outbox");
  vi.stubEnv("DATABASE_URL", databaseUrl);
  vi.stubEnv("DATABASE_URL_UNPOOLED", databaseUrl);
  vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
  vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
  return import("../../src/app/api/health/route");
}

async function dropClient(): Promise<void> {
  const holder = globalThis as GlobalWithDb;
  await holder.nutreliaDb?.$disconnect();
  delete holder.nutreliaDb;
}

describe("AC-6: GET /api/health", () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createMigratedDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(async () => {
    await dropClient();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("AC-6 answers 200 { status: ok, db: ok } with nothing else when the database is reachable", async () => {
    const { GET } = await loadRoute(database.url);
    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(BODY_OK);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("AC-6 is evaluated on every request, not frozen at build time", async () => {
    const route = await loadRoute(database.url);
    expect(route.dynamic).toBe("force-dynamic");
  });

  it("AC-6 answers 503 { status: error, db: down } and leaks nothing when the database is unreachable", async () => {
    const { GET } = await loadRoute(`postgresql://user:${SENTINEL}@127.0.0.1:1/qa-secret-db`);
    const response = await GET();
    const text = await response.text();

    expect(response.status).toBe(503);
    expect(JSON.parse(text)).toEqual(BODY_DOWN);
    const everything = `${text}${JSON.stringify([...response.headers])}`;
    for (const leak of [
      SENTINEL,
      "127.0.0.1",
      "qa-secret-db",
      "postgresql://",
      "P1001",
      "ECONNREFUSED",
    ]) {
      expect(everything).not.toContain(leak);
    }
    // One JSON line: a fixed event, a coarse reason and the request ID; no URL, host, password or
    // error detail (NUT-116 AC-1 (a)).
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(SENTINEL);
    expect(vi.mocked(console.error).mock.calls).toEqual([
      [
        JSON.stringify({
          level: "error",
          event: "health.db.failed",
          reason: "unreachable",
          requestId: "forwarded-request-0001",
        }),
      ],
    ]);
  });

  it("AC-6 an invalid environment (database URL missing) is a 503 with the fixed body and names no variable", async () => {
    const { GET } = await loadRoute("");
    const response = await GET();
    const text = await response.text();

    expect(response.status).toBe(503);
    expect(JSON.parse(text)).toEqual(BODY_DOWN);
    expect(text).not.toContain("DATABASE_URL");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("DATABASE_URL");
  });

  it("AC-6 answers 503 on wrong credentials without echoing them", async () => {
    const wrong = new URL(database.url);
    wrong.password = SENTINEL;
    const { GET } = await loadRoute(wrong.toString());
    const response = await GET();
    const text = await response.text();

    expect(response.status).toBe(503);
    expect(JSON.parse(text)).toEqual(BODY_DOWN);
    expect(text).not.toContain(SENTINEL);
    // The reason says what kind of failure it was, without a code, class or the password.
    expect(vi.mocked(console.error).mock.calls).toEqual([
      [
        JSON.stringify({
          level: "error",
          event: "health.db.failed",
          reason: "authentication",
          requestId: "forwarded-request-0001",
        }),
      ],
    ]);
  });
});

describe("AC-6: the probe is bounded when the database hangs", () => {
  let server: Server;
  const sockets = new Set<Socket>();

  beforeAll(async () => {
    // Accepts TCP connections and never answers the PostgreSQL handshake.
    server = createServer((socket) => {
      sockets.add(socket);
      socket.on("error", () => undefined);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  });
  afterAll(async () => {
    for (const socket of sockets) socket.destroy();
    await new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
    });
  });
  afterEach(async () => {
    for (const socket of sockets) socket.destroy();
    await dropClient();
    vi.unstubAllEnvs();
  });

  it("AC-6 reports the database as down within the timeout instead of waiting for the platform", async () => {
    const address = server.address();
    if (address === null || typeof address === "string") throw new Error("no listener address");
    await loadRoute(`postgresql://user:password@127.0.0.1:${String(address.port)}/hang`);
    const { isDatabaseUp } = await import("../../src/server/health");

    const started = performance.now();
    const result = await isDatabaseUp(300);
    const elapsed = performance.now() - started;

    expect(result).toEqual({ up: false, reason: "timeout" });
    expect(elapsed).toBeLessThan(2_000);
  });
});
