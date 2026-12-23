import { randomBytes } from "node:crypto";
import { createServer, type Server, type Socket } from "node:net";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as DbModule from "../../../src/server/db";
import { Prisma } from "../../../src/generated/prisma/client";
import { TEST_AUTH_SECRET, TEST_RATE_LIMIT_SECRET } from "../../support/auth-secret";
import {
  SENTINEL,
  connect,
  createMigratedDatabase,
  readRepoFile,
  urlForDatabase,
  type TestDatabase,
} from "./helpers";

// AC-6 (QA design AC6-01..AC6-04, AC6-07, AC6-10, AC6-15, SEC-06, AC8-05, AC8-06) at handler level,
// against real Postgres. The built app (outage, recovery, headers, methods) is in
// e2e/nut-12-ac6-health.spec.ts.

// The route runs inside `withRequestContext` (NUT-116 AC-1 (a)), which reads the ID the proxy
// forwarded; a direct call has no request, so the headers are supplied here.
vi.mock("next/headers", () => ({
  headers: () => Promise.resolve(new Headers({ "x-request-id": "forwarded-request-0001" })),
}));

const BODY_OK = { status: "ok", db: "ok" };
const BODY_DOWN = { status: "error", db: "down" };

interface HealthRoute {
  GET: () => Promise<Response>;
}
type GlobalWithDb = typeof globalThis & { nutreliaDb?: { $disconnect(): Promise<void> } };

async function loadRoute(databaseUrl: string): Promise<HealthRoute> {
  vi.resetModules();
  vi.stubEnv("APP_ENV", "ci");
  vi.stubEnv("EMAIL_TRANSPORT", "outbox");
  vi.stubEnv("DATABASE_URL", databaseUrl);
  vi.stubEnv("DATABASE_URL_UNPOOLED", databaseUrl);
  vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
  vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
  return import("../../../src/app/api/health/route");
}

async function dropClient(): Promise<void> {
  const holder = globalThis as GlobalWithDb;
  await holder.nutreliaDb?.$disconnect();
  delete holder.nutreliaDb;
}

/** The connection URL with a startup `application_name`, so `pg_stat_activity` can tell its sessions apart. */
function withApplicationName(url: string, applicationName: string): string {
  const tagged = new URL(url);
  tagged.searchParams.set("application_name", applicationName);
  return tagged.toString();
}

/**
 * The same server, its `postgres` maintenance database. The sampler must not connect to the database it
 * measures: `adminUrl()` follows `DATABASE_URL_UNPOOLED`, which `loadDb` points at the tagged test URL, so a
 * sampler there would carry the application's name and count itself. Measuring from `postgres` keeps every
 * sampler session out of the count, however many its pool opens (C74, #99).
 */
function maintenanceUrl(databaseUrl: string): string {
  return urlForDatabase(databaseUrl, "postgres");
}

/**
 * Sessions on one database that were opened with `applicationName`, read from the admin connection.
 * The code under test gets the tagged URL, so this counts every session its pool opens and nothing
 * else: not the harness client of `createMigratedDatabase`, not a client an earlier test closed whose
 * server-side session is still being torn down, and not another test file's connection (C74, #99).
 */
async function countSessionsOpenedBy(
  admin: ReturnType<typeof connect>,
  databaseName: string,
  applicationName: string,
): Promise<number> {
  const [row] = await admin.$queryRaw<{ sessions: number }[]>(
    Prisma.sql`SELECT count(*)::int AS sessions FROM pg_stat_activity
               WHERE datname = ${databaseName} AND application_name = ${applicationName}
                 AND backend_type = 'client backend'`,
  );
  return row?.sessions ?? 0;
}

/** Everything the runner printed through `console` while `action` ran. */
async function captureConsole(action: () => Promise<void>): Promise<string> {
  const lines: string[] = [];
  const spies = (["error", "warn", "log", "info", "debug"] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      lines.push(args.map(String).join(" "));
    }),
  );
  try {
    await action();
  } finally {
    for (const spy of spies) spy.mockRestore();
  }
  return lines.join("\n");
}

const LEAKS = [
  SENTINEL,
  "postgresql://",
  "postgres://",
  "P1001",
  "P1000",
  "P1003",
  "ECONNREFUSED",
  "ENOTFOUND",
  "getaddrinfo",
  "PrismaClient",
  "Prisma",
  "password authentication",
  "does not exist",
  "SSL",
  "FATAL",
  "stack",
];

describe("AC-6: GET /api/health at handler level", () => {
  let database: TestDatabase;
  beforeAll(async () => {
    database = await createMigratedDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });
  afterEach(async () => {
    await dropClient();
    vi.unstubAllEnvs();
  });

  it("AC6-01 200 with exactly { status, db } and nothing else, JSON, uncached", async () => {
    const { GET } = await loadRoute(database.url);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    const body: unknown = await response.json();
    expect(body).toEqual(BODY_OK);
    expect(Object.keys(body as object).sort()).toEqual(["db", "status"]);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  const wrongPassword = (): string => {
    const url = new URL(database.url);
    url.password = SENTINEL;
    return url.toString();
  };
  const missingDatabase = (): string => {
    const url = new URL(database.url);
    url.pathname = "/qa_secret_db_does_not_exist";
    return url.toString();
  };

  // [name, URL factory]. Every way a database can be "down" must answer the same fixed body.
  const failures: [string, () => string][] = [
    ["closed port", () => `postgresql://qa_user:${SENTINEL}@127.0.0.1:1/qa_secret_db`],
    [
      "unresolvable host",
      () => `postgresql://qa_user:${SENTINEL}@qa-secret-host.invalid:5432/qa_secret_db`,
    ],
    ["wrong password", wrongPassword],
    ["database that does not exist", missingDatabase],
    [
      "TLS required but not offered",
      () => `${database.url}${database.url.includes("?") ? "&" : "?"}sslmode=require`,
    ],
  ];

  it.each(failures)(
    "AC6-02 / AC6-03 %s: 503 with the fixed body, and nothing leaks into the body, headers or logs",
    async (_name, makeUrl) => {
      const { GET } = await loadRoute(makeUrl());
      let response: Response | undefined;
      const logged = await captureConsole(async () => {
        response = await GET();
      });
      expect(response?.status).toBe(503);
      const text = (await response?.text()) ?? "";
      expect(JSON.parse(text)).toEqual(BODY_DOWN);

      const surface = [text, JSON.stringify([...(response?.headers ?? [])]), logged].join("\n");
      for (const leak of [...LEAKS, "qa-secret-host", "qa_secret_db", "127.0.0.1"]) {
        expect(surface, `leaks "${leak}"`).not.toContain(leak);
      }
      // One JSON line: a fixed event, a coarse reason from a fixed list (NUT-12 STD-01) and the request
      // ID (NUT-116 AC-1 (a)): never an error message, class name, code or URL, which the leak checks
      // above would catch.
      const parsed: unknown = JSON.parse(logged);
      expect(parsed).toEqual({
        level: "error",
        event: "health.db.failed",
        reason: expect.stringMatching(/^(timeout|unreachable|authentication|error)$/) as string,
        requestId: "forwarded-request-0001",
      });
    },
  );

  it("AC6-04 the probe is a constant query: the route and probe take no input from the request", () => {
    const route = readRepoFile("src/app/api/health/route.ts");
    const probe = readRepoFile("src/server/health.ts");
    expect(route).toContain("export function GET(): Promise<Response>");
    expect(probe).toContain("Prisma.sql`SELECT 1`");
  });

  it("SEC-06 the database and probe modules never log, and the route logs one fixed event", () => {
    expect(readRepoFile("src/server/db.ts")).not.toMatch(/console\./);
    expect(readRepoFile("src/server/health.ts")).not.toMatch(/console\./);
    const route = readRepoFile("src/app/api/health/route.ts");
    // Through the logger (NUT-116 AC-1 (a)): no console call of its own, one logError with a fixed name.
    expect(route).not.toMatch(/console\./);
    expect(route.match(/logError\(/g) ?? []).toHaveLength(1);
    expect(route).toContain("logError(OPS_EVENTS.HEALTH_DB_FAILED, { reason: result.reason })");
  });
});

describe("AC-6: a database that accepts connections and never answers", () => {
  let server: Server;
  const sockets = new Set<Socket>();
  beforeAll(async () => {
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

  it("AC6-07 the route itself (default budget) answers 503 well inside the platform timeout", async () => {
    const address = server.address();
    if (address === null || typeof address === "string") throw new Error("no listener address");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { GET } = await loadRoute(`postgresql://u:p@127.0.0.1:${String(address.port)}/hang`);
    const started = performance.now();
    const response = await GET();
    const elapsed = performance.now() - started;
    vi.restoreAllMocks();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual(BODY_DOWN);
    // The probe budget is 3 s (coding standards: monitors must not wait for the platform timeout).
    expect(elapsed).toBeLessThan(5_000);
  });
});

describe("AC-8: the runtime client (src/server/db.ts)", () => {
  let database: TestDatabase;
  beforeAll(async () => {
    database = await createMigratedDatabase();
  });
  afterAll(async () => {
    await database.drop();
  });
  beforeEach(() => {
    vi.resetModules();
  });
  afterEach(async () => {
    await dropClient();
    vi.unstubAllEnvs();
  });

  async function loadDb(url: string): Promise<typeof DbModule> {
    vi.stubEnv("APP_ENV", "ci");
    vi.stubEnv("EMAIL_TRANSPORT", "outbox");
    vi.stubEnv("DATABASE_URL", url);
    vi.stubEnv("DATABASE_URL_UNPOOLED", url);
    vi.stubEnv("BETTER_AUTH_SECRET", TEST_AUTH_SECRET);
    vi.stubEnv("RATE_LIMIT_HMAC_SECRET", TEST_RATE_LIMIT_SECRET);
    return import("../../../src/server/db");
  }

  it("AC8-05 runs a Prisma.sql query through the adapter and is a singleton, also across a module reload", async () => {
    const first = await loadDb(database.url);
    const client = first.getDb();
    expect(first.getDb()).toBe(client);
    const [row] = await client.$queryRaw<{ value: number }[]>(Prisma.sql`SELECT 41 + 1 AS value`);
    expect(row?.value).toBe(42);

    // Hot reload: a new module graph must reuse the instance cached on globalThis.
    vi.resetModules();
    const second = await import("../../../src/server/db");
    expect(second.getDb()).toBe(client);
  });

  it("AC8-06 importing and creating the client never connects and never throws, even for a dead database", async () => {
    const started = performance.now();
    const loaded = await loadDb("postgresql://u:p@127.0.0.1:1/never");
    const client = loaded.getDb();
    expect(client).toBeDefined();
    expect(performance.now() - started).toBeLessThan(5_000);
  });

  it("AC6-10 the pool never holds more than 5 connections, whatever the load", async () => {
    // Every session of the code under test carries this name; sessions of anything else do not (C74).
    const applicationName = `ac6-10-${randomBytes(4).toString("hex")}`;
    const { getDb } = await loadDb(withApplicationName(database.url, applicationName));
    const client = getDb();
    const admin = connect(maintenanceUrl(database.url));
    let peak = 0;
    const state = { sampling: true };
    const sampler = (async () => {
      while (state.sampling) {
        peak = Math.max(peak, await countSessionsOpenedBy(admin, database.name, applicationName));
        await new Promise((resolve) => setTimeout(resolve, 40));
      }
    })();
    try {
      await Promise.all(
        Array.from({ length: 30 }, () => client.$queryRaw(Prisma.sql`SELECT pg_sleep(0.3)::text`)),
      );
    } finally {
      state.sampling = false;
      await sampler;
      await admin.$disconnect();
    }
    expect(peak).toBeGreaterThan(1); // the load really was concurrent
    expect(peak).toBeLessThanOrEqual(5);
  });

  it("AC6-10 the sampler counts the application's sessions and ignores other clients of the same database (C74)", async () => {
    const applicationName = `ac6-10-ctl-${randomBytes(4).toString("hex")}`;
    const { getDb } = await loadDb(withApplicationName(database.url, applicationName));
    const client = getDb();
    // Another client of the same database: the harness pool holds up to 2 sessions of its own.
    const other = connect(database.url);
    const admin = connect(maintenanceUrl(database.url));
    // Prisma queries are lazy: Promise.all is what sends them. Two on the application pool, three on the other.
    const running = Promise.all(
      [client, client, other, other, other].map((db) =>
        db.$queryRaw(Prisma.sql`SELECT pg_sleep(1)::text`),
      ),
    );
    try {
      let ours = 0;
      let everyone = 0;
      for (let attempt = 0; attempt < 50 && (ours < 2 || everyone - ours < 2); attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        // Everyone first: the application count is read afterwards, when its sessions are already up.
        const [row] = await admin.$queryRaw<{ sessions: number }[]>(
          Prisma.sql`SELECT count(*)::int AS sessions FROM pg_stat_activity WHERE datname = ${database.name}`,
        );
        everyone = row?.sessions ?? 0;
        ours = await countSessionsOpenedBy(admin, database.name, applicationName);
      }
      // The sampler itself lives in another database, so none of its sessions can read as the pool's.
      const [self] = await admin.$queryRaw<{ name: string }[]>(
        Prisma.sql`SELECT current_database() AS name`,
      );
      expect(self?.name).toBe("postgres");
      // Both application queries run on their own session; the other client's sessions are not counted.
      expect(ours).toBe(2);
      // The other client's sessions were there, and were not counted.
      expect(everyone - ours).toBeGreaterThanOrEqual(2);
    } finally {
      // A failed sleep or disconnect must not replace the assertion error above or leave a pool open.
      await Promise.allSettled([running]);
      await Promise.allSettled([other.$disconnect(), admin.$disconnect()]);
    }
  });
});

describe("AC-6: boot-time environment contract now includes both database URLs (AC6-15)", () => {
  type EnvSource = Record<string, string | undefined>;
  const base: EnvSource = {
    APP_ENV: "local",
    EMAIL_TRANSPORT: "outbox",
    BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
    RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
  };
  const good = "postgresql://user:password@localhost:5432/app";

  async function failure(source: EnvSource): Promise<Error> {
    const { parseEnv } = await import("../../../src/server/config/env-schema");
    try {
      parseEnv(source);
    } catch (error) {
      if (error instanceof Error) return error;
    }
    throw new Error("expected parseEnv to throw");
  }

  it.each(["DATABASE_URL", "DATABASE_URL_UNPOOLED"])(
    "%s: missing, blank, malformed and wrong-scheme values are rejected by name, and no value is echoed anywhere",
    async (name) => {
      const other = name === "DATABASE_URL" ? "DATABASE_URL_UNPOOLED" : "DATABASE_URL";
      const bad = [
        undefined,
        "",
        "   ",
        "http://x",
        `not-a-url-${SENTINEL}`,
        `mysql://u:${SENTINEL}@h/d`,
      ];
      for (const value of bad) {
        const error = await failure({ ...base, [other]: good, [name]: value });
        expect(error.message, JSON.stringify(value)).toContain(name);
        const everything = `${error.message}${error.stack ?? ""}${JSON.stringify(error.cause ?? "")}${JSON.stringify(error)}`;
        expect(everything).not.toContain(SENTINEL);
      }
    },
  );

  it("accepts postgres:// and postgresql://, percent-encoded passwords and Neon-shaped parameters", async () => {
    const { parseEnv } = await import("../../../src/server/config/env-schema");
    const env = parseEnv({
      ...base,
      DATABASE_URL:
        "postgres://u:p%40ss%2Fword@ep-quiet-1234-pooler.example.test/db?sslmode=require&channel_binding=require",
      DATABASE_URL_UNPOOLED: "postgresql://u:p%40ss@ep-quiet-1234.example.test/db?sslmode=require",
    });
    expect(env.DATABASE_URL).toContain("-pooler");
    expect(env.DATABASE_URL_UNPOOLED).not.toContain("-pooler");
  });
});
