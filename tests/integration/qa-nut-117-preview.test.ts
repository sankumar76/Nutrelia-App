import type * as ReactModule from "react";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import messages from "../../src/messages/en.json";
import { captureLogs } from "../support/qa-logs";
import {
  intlServerModule,
  nextHeadersModule,
  nextNavigationModule,
  nextState,
  PASSWORD,
  startQaApp,
  type QaApp,
} from "../support/qa-app";

// QA acceptance for NUT-117 AC-2 on APP_ENV=preview (docs/07-qa/NUT-117-test-cases.md AC1-09,
// AC2-08): a non-test address gets no mail and no provider call, whatever account exists. The
// provider SDK is a stand-in; the transport is `resend` so that a call would be seen.

const { tasks, sdkSend } = vi.hoisted(() => ({
  tasks: [] as (() => unknown)[],
  sdkSend: vi.fn(() => Promise.resolve({ data: { id: "stub" }, error: null, headers: null })),
}));
vi.mock("next/server", () => ({
  after: (task: () => unknown) => {
    tasks.push(task);
  },
}));
vi.mock("next/headers", () => nextHeadersModule());
vi.mock("next/headers.js", () => nextHeadersModule());
vi.mock("next/navigation", () => nextNavigationModule());
vi.mock("next-intl/server", () => intlServerModule());
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof ReactModule>()),
  cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));
vi.mock("resend", () => ({
  Resend: class {
    readonly emails = { send: sdkSend };
  },
}));

const OK = { ok: true, data: null };
let app: QaApp;

async function deliver(): Promise<void> {
  for (const task of tasks.splice(0)) await task();
}

beforeAll(async () => {
  app = await startQaApp({
    appEnv: "preview",
    extraEnv: {
      EMAIL_TRANSPORT: "resend",
      RESEND_API_KEY: "FAKE_KEY_NOT_REAL_0000",
      EMAIL_FROM: "Nutrelia <noreply@example.test>",
    },
  });
});
afterAll(async () => {
  await app.stop();
});
beforeEach(() => {
  tasks.length = 0;
  sdkSend.mockClear();
  nextState().headers = new Headers();
  nextState().jar.clear();
});

describe("NUT-117 AC-2 on the preview", () => {
  it("AC1-09 refuses a sign-up with a non-test address and schedules no mail", async () => {
    const answer = await app.register(
      { username: "q117p_refused", email: "q117.refused@gmail.com", password: PASSWORD },
      "203.0.113.81",
    );
    expect(answer).toMatchObject({
      ok: false,
      error: { fieldErrors: { email: [messages.Auth.register.errors.previewEmail] } },
    });
    expect(tasks).toHaveLength(0);
    expect(await app.db.appUser.count()).toBe(0);
    expect(await app.db.emailOutbox.count()).toBe(0);
    expect(sdkSend).not.toHaveBeenCalled();
  });

  it("AC2-08 a resend for a seeded unverified non-test account is accepted, writes no row and calls no provider", async () => {
    await expect(
      app.register(
        { username: "q117p_seeded", email: "q117.seeded@example.com", password: PASSWORD },
        "203.0.113.82",
      ),
    ).resolves.toEqual(OK);
    await deliver();
    await app.db.appUser.update({
      where: { email: "q117.seeded@example.com" },
      data: { email: "q117.seeded@gmail.com" },
    });
    await app.db.emailOutbox.deleteMany();
    sdkSend.mockClear();
    nextState().headers = new Headers({ "x-forwarded-for": "203.0.113.83" });
    const logs = captureLogs();
    let answer: unknown;
    try {
      answer = await app.actions.resendVerificationAction({ email: "q117.seeded@gmail.com" });
      expect(tasks).toHaveLength(1);
      await deliver();
    } finally {
      logs.restore();
    }
    expect(answer).toEqual(OK);
    expect(await app.db.emailOutbox.count()).toBe(0);
    expect(sdkSend).not.toHaveBeenCalled();
    const written = logs.raw.join("\n");
    process.stdout.write(`AC2-08 log lines: ${written}\n`);
    expect(written).not.toBe("");
    expect(written).not.toContain("q117.seeded");
    expect(written).not.toContain("gmail.com");
    expect(written).not.toContain("token=");
  });
});
