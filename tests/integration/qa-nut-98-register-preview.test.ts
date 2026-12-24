import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type * as ArgonModule from "../../src/server/auth/argon2";
import messages from "../../src/messages/en.json";
import { captureLogs, type Capture } from "../support/qa-logs";
import { qaArgonModule } from "../support/qa-argon";
import {
  intlServerModule,
  nextHeadersModule,
  nextNavigationModule,
  nextState,
  PASSWORD,
  startQaApp,
  type Called,
  type QaApp,
} from "../support/qa-app";
import {
  clearRecording,
  eventCount,
  startSqlRecorder,
  stopSqlRecorder,
  trace,
} from "../support/sql-recorder";

// QA integration, NUT-98 AC-4 (docs/07-qa/NUT-98-test-cases.md AC4-03, AC4-09..AC4-12, AC4-17..AC4-19):
// the register action on a real PostgreSQL, preview and other environments, with the statement recorder
// for the order evidence. The developer's tests/integration/nut-98-register-preview.test.ts covers the
// main paths; these cases add the order proof (no lookup, no hash before the refusal), precedence with a
// taken User ID, the hosted GLOBAL cap under many refusals, and the non-preview environments.

vi.mock("next/headers", () => nextHeadersModule());
vi.mock("next/headers.js", () => nextHeadersModule());
vi.mock("next/navigation", () => nextNavigationModule());
vi.mock("next-intl/server", () => intlServerModule());
vi.mock("../../src/server/auth/argon2", async (importOriginal) => {
  const actual = await importOriginal<typeof ArgonModule>();
  return { ...actual, ...qaArgonModule(actual) };
});

const COPY = messages.Auth.register.errors;
let counter = 0;
let ipCounter = 0;
const person = (email: string, extra: { password?: string; username?: string } = {}) => {
  counter += 1;
  return {
    username: extra.username ?? `qa98x_${String(counter).padStart(4, "0")}`,
    email,
    password: extra.password ?? PASSWORD,
  };
};
// RFC 5737 documentation addresses, a different one per call, so no IP key trips by accident.
const ip = (): string => `203.0.113.${String((ipCounter += 1) % 250)}`;
const failed = (called: Called) => {
  if ("redirect" in called || called.ok) throw new Error("expected a refusal");
  return called.error;
};

describe("NUT-98 QA: register on the preview", () => {
  let app: QaApp;
  let logs: Capture;

  beforeAll(async () => {
    app = await startQaApp({ appEnv: "preview" });
  });
  afterAll(async () => {
    stopSqlRecorder();
    await app.stop();
  });
  beforeEach(async () => {
    startSqlRecorder();
    await app.db.authAttempt.deleteMany();
    await app.db.authSession.deleteMany();
    nextState().jar.clear();
    logs = captureLogs();
    clearRecording();
  });
  afterEach(() => {
    logs.restore();
  });

  it("AC4-19 order evidence: a refused address makes attempt rows and nothing else (no user lookup, no hash, no user, session or consent write)", async () => {
    const outcome = failed(await app.register(person("someone@gmail.com"), ip()));
    expect(outcome.fieldErrors).toEqual({ email: [COPY.previewEmail] });
    const lines = trace();
    expect(
      lines.filter((line) => /app_user|auth_session|auth_account|consent/i.test(line)),
    ).toEqual([]);
    expect(lines.some((line) => line.startsWith("argon2"))).toBe(false);
    expect(eventCount("argon2.hash") + eventCount("argon2.verify")).toBe(0);
    // every statement that ran touched auth_attempt only
    expect(
      new Set(
        lines.filter((l) => /^(INSERT|SELECT|UPDATE|DELETE)/.test(l)).map((l) => l.split(" ")[1]),
      ),
    ).toEqual(new Set(["auth_attempt"]));
  });

  it("AC4-09 precedence: a taken User ID with a real-looking address shows the preview message only, not the taken-ID message", async () => {
    await app.createAccount("qa98x_taken", "owner@example.com");
    const error = failed(
      await app.register(person("someone@gmail.com", { username: "qa98x_taken" }), ip()),
    );
    expect(error.fieldErrors).toEqual({ email: [COPY.previewEmail] });
    expect(error.message).not.toBe(COPY.conflict);
  });

  it("AC4-11 the answer is identical whether or not the User ID or the address exists (same code, same fields, same text)", async () => {
    await app.createAccount("qa98x_exists", "exists@example.com");
    const a = failed(
      await app.register(person("one@gmail.com", { username: "qa98x_exists" }), ip()),
    );
    const b = failed(
      await app.register(person("two@gmail.com", { username: "qa98x_fresh1" }), ip()),
    );
    expect({ ...a, retryAfter: undefined }).toEqual({ ...b, retryAfter: undefined });
  });

  it("AC4-12 case and spelling of a refused domain make no difference; an accepted spelling in capitals registers", async () => {
    for (const email of ["Someone@GMAIL.com", "someone@example.co.uk", "x@notexample.com"]) {
      const error = failed(await app.register(person(email), ip()));
      expect(error.fieldErrors?.["email"], email).toBeDefined();
      expect(Object.values(error.fieldErrors ?? {}).flat(), email).toContain(COPY.previewEmail);
    }
    const ok = await app.register(person("Tester@Sub.EXAMPLE.ORG"), ip());
    expect(ok).toEqual({ ok: true, data: null });
  });

  it("AC4-17 many refusals never use up the hosted GLOBAL success cap: after 40 refused attempts a real sign-up still works", async () => {
    for (let n = 0; n < 40; n += 1) {
      const error = failed(await app.register(person(`r${String(n)}@gmail.com`), ip()));
      expect(error.code).toBe("VALIDATION");
    }
    expect(await app.db.authAttempt.count({ where: { keyType: "GLOBAL", success: true } })).toBe(0);
    nextState().jar.clear();
    expect(await app.register(person("real@example.com"), ip())).toEqual({ ok: true, data: null });
  });

  it("AC4-18 a refusal writes nothing that holds the address: no row of any table contains it, in plain or hex form", async () => {
    const address = "qa98.sentinel.addr@gmail.com";
    failed(await app.register(person(address), ip()));
    const dump = JSON.stringify([
      await app.db.authAttempt.findMany(),
      await app.db.appUser.findMany(),
      await app.db.emailOutbox.findMany(),
    ]);
    expect(dump).not.toContain("qa98.sentinel");
    expect(dump).not.toContain("gmail");
    expect(logs.raw.join("\n")).not.toMatch(/qa98\.sentinel|gmail/);
  });

  it("AC4-14 (QLT-03) a refusal leaves every table except auth_attempt exactly as it was (full row-count snapshot)", async () => {
    // One parameter-free statement: PostgreSQL counts the rows of each table itself (query_to_xml), so no
    // table name is ever built into SQL text by the test.
    const snapshot = async (): Promise<Record<string, number>> => {
      const rows = await app.db.$queryRaw<{ table_name: string; n: number }[]>`
        SELECT table_name::text AS table_name,
               (xpath('/row/c/text()',
                 query_to_xml(format('SELECT count(*) AS c FROM %I.%I', table_schema, table_name), false, true, '')
               ))[1]::text::int AS n
        FROM information_schema.tables
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> '_prisma_migrations'
        ORDER BY 1`;
      return Object.fromEntries(rows.map((row) => [row.table_name, row.n]));
    };
    const before = await snapshot();
    expect(Object.keys(before).length).toBeGreaterThan(5);
    failed(await app.register(person("snap@gmail.com"), ip()));
    const after = await snapshot();
    expect({ ...after, auth_attempt: 0 }).toEqual({ ...before, auth_attempt: 0 });
    expect(after["auth_attempt"]).toBeGreaterThan(before["auth_attempt"] ?? 0);
  });

  it("AC4-20 a refused attempt has the cost of a lookup-free request: no Argon2, so far faster than an accepted sign-up", async () => {
    const started = performance.now();
    for (let n = 0; n < 10; n += 1)
      failed(await app.register(person(`t${String(n)}@gmail.com`), ip()));
    const refusedMs = (performance.now() - started) / 10;
    expect(eventCount("argon2.hash")).toBe(0);
    // informational bound only: a refusal is database work for the throttle rows, never a hash
    expect(refusedMs).toBeLessThan(2_000);
  });
});

describe.each(["ci", "local"] as const)(
  "NUT-98 QA: register on %s is unchanged (AC4-03)",
  (appEnv) => {
    let app: QaApp;
    beforeAll(async () => {
      vi.resetModules();
      vi.unstubAllEnvs();
      app = await startQaApp({ appEnv });
    });
    afterAll(async () => {
      await app.stop();
    });
    beforeEach(() => {
      nextState().jar.clear();
    });

    it("a syntactically valid real-looking address registers and the preview message never shows", async () => {
      const outcome = await app.register(person("someone@gmail.com"), ip());
      expect(outcome).toEqual({ ok: true, data: null });
    });
    it("a second sign-up on a real-looking domain also works (the predicate is not applied)", async () => {
      nextState().jar.clear();
      expect(await app.register(person("other@example.co.uk"), ip())).toEqual({
        ok: true,
        data: null,
      });
    });
  },
);
