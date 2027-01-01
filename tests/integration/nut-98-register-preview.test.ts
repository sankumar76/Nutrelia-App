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
} from "../support/sql-recorder";

// NUT-98 AC-4 (D-030, A-ARCH-12): on the preview the register action refuses an address that is not a
// test address, with one message on the Email field, before any account lookup or hash. The REAL
// registerAction and Better Auth on a real PostgreSQL (APP_ENV=preview); Argon2 is a counting stand-in.
// Order under test (PO ruling 15534): age check, Zod, throttle, preview address check, common
// password, lookups, hash. The refused address still counts toward the NUT-97 keys and the GLOBAL
// reservation is released (QA-OQ-2). Other environments are covered by the service and action unit
// tests (a real-looking address is accepted off the preview) and by every existing ci integration test.

vi.mock("next/headers", () => nextHeadersModule());
vi.mock("next/headers.js", () => nextHeadersModule());
vi.mock("next/navigation", () => nextNavigationModule());
vi.mock("next-intl/server", () => intlServerModule());
vi.mock("../../src/server/auth/argon2", async (importOriginal) => {
  const actual = await importOriginal<typeof ArgonModule>();
  return { ...actual, ...qaArgonModule(actual) };
});

const COPY = messages.Auth.register.errors;
const REAL_LOOKING = "someone@gmail.com";
const TEST_ADDRESS = "someone@example.com";
const SINK = "delivered+nut98@resend.dev";

let app: QaApp;
let logs: Capture;
let counter = 0;
let addressCounter = 0;

/** A fresh documentation address per call, so no IP key trips by accident. */
const fresh = (): string => `198.51.100.${String((addressCounter += 1) % 250)}`;
const person = (email: string): { username: string; email: string; password: string } => {
  counter += 1;
  return { username: `qa98_${String(counter).padStart(3, "0")}`, email, password: PASSWORD };
};
const argonOps = (): number => eventCount("argon2.hash") + eventCount("argon2.verify");
const years = (n: number): string => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear() - n, 0, 1)).toISOString().slice(0, 10);
};
/** Row counts of every table a sign-up or an email could write, except the throttle's own rows. */
async function written() {
  const [users, sessions, accounts, verifications, profiles, outbox] = await Promise.all([
    app.db.appUser.count(),
    app.db.authSession.count(),
    app.db.authAccount.count(),
    app.db.authVerification.count(),
    app.db.profile.count(),
    app.db.emailOutbox.count(),
  ]);
  return { users, sessions, accounts, verifications, profiles, outbox };
}
const emailRows = () => app.db.authAttempt.findMany({ where: { keyType: "EMAIL" } });
const failed = (called: Called) => {
  if ("redirect" in called) throw new Error("expected a refusal, got a redirect");
  return called.error;
};

beforeAll(async () => {
  app = await startQaApp({ appEnv: "preview" });
  startSqlRecorder();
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

describe("NUT-98 AC-4 the preview sign-up address check", () => {
  it("AC-4 a real-looking address is refused with one message on Email; nothing is saved and no hash is made", async () => {
    const before = await written();
    const error = failed(await app.register(person(REAL_LOOKING), fresh()));
    expect(error.code).toBe("VALIDATION");
    expect(error.fieldErrors).toEqual({ email: [COPY.previewEmail] });
    // No user, session, account, verification, profile (date of birth, consent) or outbox row.
    expect(await written()).toEqual(before);
    expect(argonOps()).toBe(0);
    expect(logs.raw.join("\n")).not.toContain(REAL_LOOKING);
  });

  it("AC-4 the reserved test domains and the Resend sinks are accepted and the account is created", async () => {
    for (const email of [TEST_ADDRESS, "a.b@mail.example.test", "x@foo.example.org", SINK]) {
      const outcome = await app.register(person(email), fresh());
      expect(outcome, email).toEqual({ redirect: "/diary" });
      nextState().jar.clear();
    }
  });

  it("AC-4 no enumeration: a real-looking address that already has an account gets the same message", async () => {
    // Accounts on the preview are test addresses, so the case is built by placing the row directly.
    await app.createAccount("qa98_owner", "owner@example.com");
    await app.db.appUser.updateMany({
      where: { username: "qa98_owner" },
      data: { email: "owner@gmail.com" },
    });
    const error = failed(await app.register(person("owner@gmail.com"), fresh()));
    expect(error.code).toBe("VALIDATION");
    expect(error.fieldErrors).toEqual({ email: [COPY.previewEmail] });
    expect(error.message).not.toBe(COPY.conflict);
  });

  it("AC-4 a refused attempt still counts toward the throttle keys, and the GLOBAL reservation is released", async () => {
    const address = person(REAL_LOOKING);
    failed(await app.register(address, fresh()));
    const rows = await app.db.authAttempt.findMany({ orderBy: { id: "asc" } });
    const byType = (keyType: string) => rows.filter((row) => row.keyType === keyType);
    expect(byType("EMAIL")).toHaveLength(1);
    expect(byType("USERNAME")).toHaveLength(1);
    expect(byType("IP")).toHaveLength(1);
    expect(byType("EMAIL")[0]?.success).toBe(false);
    // The hosted cap reserved a slot for the attempt and released it: one GLOBAL row, settled false.
    expect(byType("GLOBAL")).toHaveLength(1);
    expect(byType("GLOBAL")[0]?.success).toBe(false);
    expect(await app.db.authAttempt.count({ where: { keyType: "GLOBAL", success: true } })).toBe(0);
  });

  it("AC-4 the throttle wins: after five refusals on one address the sixth is the throttle message, not the preview one", async () => {
    for (let n = 1; n <= 5; n += 1) {
      const error = failed(await app.register(person(REAL_LOOKING), fresh()));
      expect(error.fieldErrors).toEqual({ email: [COPY.previewEmail] });
    }
    expect(await emailRows()).toHaveLength(5);
    const sixth = failed(await app.register(person(REAL_LOOKING), fresh()));
    expect(sixth.code).toBe("RATE_LIMITED");
    expect(sixth.message).toBe(COPY.rateLimited);
    expect(sixth.fieldErrors).toBeUndefined();
  });

  it("AC-4 the under-18 block wins and shows no preview message", async () => {
    const error = failed(
      await app.register({ ...person(REAL_LOOKING), dateOfBirth: years(10) }, fresh()),
    );
    expect(error.message).toBe(COPY.underAge);
    expect(error.reason).toBe("UNDERAGE");
    expect(error.fieldErrors).toBeUndefined();
    expect(await app.db.authAttempt.count()).toBe(0);
  });

  it("AC-4 a Zod error comes alone: a malformed address and a weak password never carry the preview message", async () => {
    const error = failed(
      await app.register({ ...person("not-an-address"), password: "short" }, fresh()),
    );
    expect(error.code).toBe("VALIDATION");
    const texts = Object.values(error.fieldErrors ?? {}).flat();
    expect(texts).not.toContain(COPY.previewEmail);
    expect(Object.keys(error.fieldErrors ?? {})).toContain("email");
    // Zod errors are answered before the throttle: no attempt row.
    expect(await app.db.authAttempt.count()).toBe(0);
  });

  it("AC-4 the preview message wins over the common-password message", async () => {
    const error = failed(
      await app.register({ ...person(REAL_LOOKING), password: "password1234" }, fresh()),
    );
    expect(error.fieldErrors).toEqual({ email: [COPY.previewEmail] });
  });
});
