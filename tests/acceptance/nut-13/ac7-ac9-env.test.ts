import { describe, expect, it, vi } from "vitest";
import { runVercelBuild, type BuildLog, type BuildStep } from "../../../scripts/vercel-build";
import { EnvValidationError, parseEnv } from "../../../src/server/config/env-schema";
import {
  TEST_AUTH_SECRET,
  TEST_DEV_PAGES_KEY,
  TEST_RATE_LIMIT_SECRET,
} from "../../support/auth-secret";
import { readText } from "../../support/files";

// NUT-13 QA acceptance for AC-7 (boot validation by transport) and AC-9 (APP_ENV refusal),
// design cases AC7-01..AC7-12 and AC9-01..AC9-07. Values are placeholders; sentinels prove no echo.

const DB = {
  DATABASE_URL: "postgresql://u:p@localhost:5432/db",
  DATABASE_URL_UNPOOLED: "postgresql://u:p@localhost:5432/db",
  // Required since STORY-02.01; the NUT-13 cases are about the other variables.
  BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
  RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
};
const KEY = ["FAKE", "KEY", "NOT", "REAL", "0000"].join("_");
const FROM = "Nutrelia <noreply@example.test>";
const resendEnv = { EMAIL_TRANSPORT: "resend", RESEND_API_KEY: KEY, EMAIL_FROM: FROM };

function fault(source: Record<string, string | undefined>): EnvValidationError {
  try {
    parseEnv(source);
  } catch (error) {
    if (error instanceof EnvValidationError) return error;
    throw error;
  }
  throw new Error("expected EnvValidationError");
}

describe("AC-7 resend needs its key and sender", () => {
  it("AC7-01 returns both values", () => {
    const env = parseEnv({ ...DB, APP_ENV: "ci", ...resendEnv });
    expect(env).toMatchObject({ EMAIL_TRANSPORT: "resend", RESEND_API_KEY: KEY, EMAIL_FROM: FROM });
  });

  it("AC7-02 names the missing variable, both, in a deterministic order", () => {
    const base = { ...DB, APP_ENV: "ci", ...resendEnv };
    const noKey = fault({ ...base, RESEND_API_KEY: undefined });
    expect(noKey.variables).toEqual(["RESEND_API_KEY"]);
    expect(noKey.message).toMatch(/RESEND_API_KEY \(missing\)/);
    expect(fault({ ...base, EMAIL_FROM: undefined }).variables).toEqual(["EMAIL_FROM"]);
    const both = [
      fault({ ...base, RESEND_API_KEY: undefined, EMAIL_FROM: undefined }).variables,
      fault({
        EMAIL_FROM: undefined,
        RESEND_API_KEY: undefined,
        EMAIL_TRANSPORT: "resend",
        APP_ENV: "ci",
        ...DB,
      }).variables,
    ];
    expect(both[0]).toEqual(["RESEND_API_KEY", "EMAIL_FROM"]);
    expect(both[1]).toEqual(both[0]);
  });

  it.each(["", " ", "   ", "\t", "\n", " \t \n "])(
    "AC7-03 whitespace-only %j counts as MISSING for both variables, value not echoed",
    (blank) => {
      for (const name of ["RESEND_API_KEY", "EMAIL_FROM"]) {
        const error = fault({ ...DB, APP_ENV: "ci", ...resendEnv, [name]: blank });
        expect(error.variables).toEqual([name]);
        expect(error.message).toContain(`${name} (missing)`);
      }
    },
  );

  it("AC7-03 a value with real text and surrounding whitespace is accepted and trimmed (round 2, B1)", () => {
    for (const padded of [" abc ", "abc\n", "\tabc\r\n", "  abc"]) {
      const env = parseEnv({ ...DB, APP_ENV: "ci", ...resendEnv, RESEND_API_KEY: padded });
      expect(env).toMatchObject({ EMAIL_TRANSPORT: "resend" });
      expect(Reflect.get(env, "RESEND_API_KEY")).toBe("abc");
    }
  });

  it("AC7-03 the sender is trimmed too, and an inner CR or LF is still refused (header injection)", () => {
    const env = parseEnv({
      ...DB,
      APP_ENV: "ci",
      ...resendEnv,
      EMAIL_FROM: "  Nutrelia <noreply@example.test>\n",
    });
    expect(Reflect.get(env, "EMAIL_FROM")).toBe("Nutrelia <noreply@example.test>");
    for (const bad of [
      "Nutrelia\r\nBcc: x@example.test <noreply@example.test>",
      "Nutrelia <noreply@example.test>\r\nBcc: x@example.test",
      "noreply@example.test\nBcc: x@example.test",
    ])
      expect(() => parseEnv({ ...DB, APP_ENV: "ci", ...resendEnv, EMAIL_FROM: bad })).toThrow();
  });

  it("AC7-03 with outbox, blank or whitespace Resend values are ignored", () => {
    const env = parseEnv({
      ...DB,
      APP_ENV: "ci",
      EMAIL_TRANSPORT: "outbox",
      RESEND_API_KEY: "  ",
      EMAIL_FROM: "\t",
    });
    expect(env.EMAIL_TRANSPORT).toBe("outbox");
  });

  it("AC7-04 outbox boots with neither, with both, and with a malformed sender", () => {
    for (const extra of [
      {},
      { RESEND_API_KEY: KEY, EMAIL_FROM: FROM },
      { EMAIL_FROM: "not an address <<" },
    ]) {
      expect(
        parseEnv({ ...DB, APP_ENV: "local", EMAIL_TRANSPORT: "outbox", ...extra }).EMAIL_TRANSPORT,
      ).toBe("outbox");
    }
  });

  it.each([KEY, "x", "k".repeat(300), "re_" + "a".repeat(10)])(
    "AC7-05 no provider-prefix or length check: a key of %j length passes",
    (key) => {
      expect(
        parseEnv({ ...DB, APP_ENV: "ci", ...resendEnv, RESEND_API_KEY: key.slice(0, 400) })
          .EMAIL_TRANSPORT,
      ).toBe("resend");
    },
  );

  it("AC7-06 EMAIL_FROM shape: observations (accepted vs rejected)", () => {
    const outcome = (from: string): "accepted" | "rejected" => {
      try {
        parseEnv({ ...DB, APP_ENV: "ci", ...resendEnv, EMAIL_FROM: from });
        return "accepted";
      } catch {
        return "rejected";
      }
    };
    expect(outcome("Nutrelia <noreply@example.test>")).toBe("accepted");
    expect(outcome("noreply@example.test")).toBe("accepted");
    expect(outcome("Nutrelia <onboarding@resend.dev>")).toBe("accepted");
    // Recorded (not specified by the AC): the developer chose to reject these.
    expect(outcome("Nutrelia")).toBe("rejected");
    expect(outcome("<>")).toBe("rejected");
    expect(outcome("Nutrelia <a@example.test>\r\nBcc: x@example.test")).toBe("rejected");
    expect(outcome("Nutrelia\n<a@example.test>")).toBe("rejected");
    expect(outcome(`${"n".repeat(310)} <a@example.test>`)).toBe("rejected");
  });

  it("AC7-07 no value leaks into message, variables, stack or cause", () => {
    const sentinel = "SENTINEL_ENV_VALUE_77aa";
    const cases = [
      {
        ...DB,
        DATABASE_URL: `postgresql://u:${sentinel}@bad host/db`,
        APP_ENV: `x${sentinel}`,
        EMAIL_TRANSPORT: "resend",
        RESEND_API_KEY: undefined,
        EMAIL_FROM: `${sentinel} <<`,
      },
      {
        ...DB,
        APP_ENV: sentinel,
        EMAIL_TRANSPORT: sentinel,
        RESEND_API_KEY: sentinel,
        EMAIL_FROM: sentinel,
      },
      {
        ...DB,
        APP_ENV: "ci",
        EMAIL_TRANSPORT: "resend",
        RESEND_API_KEY: "  ",
        EMAIL_FROM: `${sentinel}\r\n`,
      },
    ];
    for (const source of cases) {
      const error = fault(source);
      const text = JSON.stringify([
        error.message,
        error.variables,
        error.stack,
        String(error.cause),
      ]);
      expect(text).not.toContain(sentinel);
    }
  });

  it("AC7-09 .env.example names RESEND_API_KEY and EMAIL_FROM with empty values, documents the default", () => {
    const text = readText(".env.example");
    const assignments = [...text.matchAll(/^([A-Z][A-Z0-9_]*)=(.*)$/gm)].map((m) => [m[1], m[2]]);
    const names = assignments.map(([name]) => name);
    for (const required of [
      "APP_ENV",
      "EMAIL_TRANSPORT",
      "RESEND_API_KEY",
      "EMAIL_FROM",
      "DATABASE_URL",
      "DATABASE_URL_UNPOOLED",
    ]) {
      expect(names).toContain(required);
    }
    expect(assignments.every(([, value]) => value === "")).toBe(true);
    expect(text).toMatch(/outbox/);
    expect(text).toMatch(/\/dev\/outbox/);
    expect(text).not.toMatch(/\bre_[A-Za-z0-9]{20,}/);
    expect(text).not.toMatch(/NEXT_PUBLIC_(RESEND|EMAIL)/);
  });
});

describe("AC-9 APP_ENV is required and validated, for both transports", () => {
  const transports = [{ EMAIL_TRANSPORT: "outbox" }, resendEnv] as const;
  const BAD: readonly (string | undefined)[] = [
    undefined,
    "",
    " ",
    "\t",
    "production",
    "prod",
    "staging",
    "test",
    "development",
    "Preview",
    "PREVIEW",
    " preview",
    "preview ",
    "ci2",
    "local,ci",
  ];

  it.each(transports.flatMap((t) => BAD.map((v) => [t.EMAIL_TRANSPORT, v] as const)))(
    "AC9-01 %s with APP_ENV=%j refuses and names APP_ENV (missing for unset/empty, invalid otherwise)",
    (transport, value) => {
      const t = transports.find((x) => x.EMAIL_TRANSPORT === transport);
      const error = fault({ ...DB, ...t, APP_ENV: value });
      expect(error.variables).toContain("APP_ENV");
      const expected = value === undefined || value === "" ? "missing" : "invalid";
      expect(error.message).toContain(`APP_ENV (${expected})`);
    },
  );

  it.each(["local", "ci", "preview"])("AC9-01 %s passes under both transports", (value) => {
    // The preview also needs the developer pages key (NUT-98 AC-6); the other environments ignore it.
    const devKey = { DEV_PAGES_KEY: TEST_DEV_PAGES_KEY };
    expect(parseEnv({ ...DB, ...devKey, EMAIL_TRANSPORT: "outbox", APP_ENV: value }).APP_ENV).toBe(
      value,
    );
    expect(parseEnv({ ...DB, ...devKey, ...resendEnv, APP_ENV: value }).APP_ENV).toBe(value);
  });

  it("AC9-02 no APP_ENV/RESEND/FROM/DATABASE sentinel appears in any error field", () => {
    const s = (name: string) => `SENTINEL_${name}_6e1d`;
    const error = fault({
      APP_ENV: s("APP_ENV"),
      EMAIL_TRANSPORT: "resend",
      RESEND_API_KEY: s("KEY"),
      EMAIL_FROM: s("FROM"),
      DATABASE_URL: s("DB"),
      DATABASE_URL_UNPOOLED: s("DBU"),
    });
    const text = JSON.stringify([error.message, error.variables, error.stack, String(error.cause)]);
    expect(text).not.toContain("SENTINEL_");
    expect(error.variables).toContain("APP_ENV");
  });

  it("AC9-05 several faults at once give ONE error naming every offender in a fixed order", () => {
    const first = fault({ ...DB, APP_ENV: "production", EMAIL_TRANSPORT: "smtp" });
    expect(first.variables).toEqual(["APP_ENV", "EMAIL_TRANSPORT"]);
    for (const transport of ["Outbox", "", "smtp", undefined]) {
      expect(fault({ ...DB, APP_ENV: undefined, EMAIL_TRANSPORT: transport }).variables).toEqual([
        "APP_ENV",
        "EMAIL_TRANSPORT",
      ]);
    }
    const mixed = fault({ ...DB, APP_ENV: "x", EMAIL_TRANSPORT: "resend" });
    expect(mixed.variables).toEqual(["APP_ENV", "RESEND_API_KEY", "EMAIL_FROM"]);
  });

  it("AC9-06 APP_ENV is required whatever the transport; EMAIL_TRANSPORT is required whatever APP_ENV", () => {
    expect(fault({ ...DB, EMAIL_TRANSPORT: "outbox", APP_ENV: "production" }).variables).toEqual([
      "APP_ENV",
    ]);
    expect(fault({ ...DB, EMAIL_TRANSPORT: "smtp", APP_ENV: "ci" }).variables).toEqual([
      "EMAIL_TRANSPORT",
    ]);
  });
});

describe("AC7-12 and AC9-07 the Vercel build refuses on the same rule", () => {
  function run(env: Record<string, string | undefined>) {
    const steps: BuildStep[] = [];
    const lines: string[] = [];
    const log: BuildLog = { info: (m) => lines.push(m), error: (m) => lines.push(m) };
    const code = runVercelBuild(
      { VERCEL_ENV: "preview", ...DB, ...env },
      (step) => (steps.push(step), 0),
      log,
    );
    return { code, steps, text: lines.join("\n") };
  }
  const STOPPED = "vercel-build stopped before touching the database";

  it.each([undefined, "", "   "])(
    "AC7-12 resend with EMAIL_FROM=%j: stops, names EMAIL_FROM, runs no step",
    (from) => {
      const r = run({ APP_ENV: "preview", ...resendEnv, EMAIL_FROM: from });
      expect(r.code).toBe(1);
      expect(r.steps).toHaveLength(0);
      expect(r.text).toContain(STOPPED);
      expect(r.text).toContain("EMAIL_FROM");
      expect(r.text).not.toContain(KEY);
    },
  );

  it("AC7-12 resend without the key names RESEND_API_KEY", () => {
    const r = run({ APP_ENV: "preview", ...resendEnv, RESEND_API_KEY: "  " });
    expect(r.code).toBe(1);
    expect(r.text).toContain("RESEND_API_KEY (missing)");
  });

  it("AC7-12 outbox with neither variable proceeds through all steps", () => {
    const r = run({
      APP_ENV: "preview",
      EMAIL_TRANSPORT: "outbox",
      DEV_PAGES_KEY: TEST_DEV_PAGES_KEY,
    });
    expect(r.code).toBe(0);
    expect(r.steps.map((s) => s.label)).toEqual([
      "prisma migrate deploy",
      "prisma db seed",
      "next build",
    ]);
  });

  it.each([undefined, "", "production", "Preview"])(
    "AC9-07 APP_ENV=%j stops, names APP_ENV, runs no step",
    (appEnv) => {
      const r = run({ APP_ENV: appEnv, EMAIL_TRANSPORT: "outbox" });
      expect(r.code).toBe(1);
      expect(r.steps).toHaveLength(0);
      expect(r.text).toContain(STOPPED);
      expect(r.text).toContain("APP_ENV");
      expect(vi.isMockFunction(r.steps)).toBe(false);
    },
  );
});
