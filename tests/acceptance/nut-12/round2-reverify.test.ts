import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import {
  decideBuild,
  runVercelBuild,
  shouldRunBuild,
  type BuildStep,
} from "../../../scripts/vercel-build";
import { assertLocalDatabase } from "../../integration/setup";
import {
  TEST_AUTH_SECRET,
  TEST_DEV_PAGES_KEY,
  TEST_RATE_LIMIT_SECRET,
} from "../../support/auth-secret";
import { SENTINEL } from "./helpers";

// Round-2 re-verification of the architecture v1.0.4 rulings and of DEF-003, with rows the
// round-1 tests did not have. Pure logic (no database, no child process), so it is fast and
// independent of machine load; the real script and a real database are covered in
// architecture-v104.test.ts.

type Environment = Record<string, string | undefined>;

/** Runs the chain with a recording executor and returns what was logged and which steps started. */
function run(env: Environment) {
  const started: string[] = [];
  const errors: string[] = [];
  const code = runVercelBuild(
    env,
    (step: BuildStep) => {
      started.push(step.label);
      return 0;
    },
    {
      info: () => undefined,
      error: (message) => errors.push(message),
    },
  );
  return { code, started, errors };
}

const VALID: Environment = {
  APP_ENV: "preview",
  EMAIL_TRANSPORT: "outbox",
  DATABASE_URL: "postgresql://u:p@localhost:5432/x",
  DATABASE_URL_UNPOOLED: "postgresql://u:p@localhost:5432/x",
  BETTER_AUTH_SECRET: TEST_AUTH_SECRET,
  RATE_LIMIT_HMAC_SECRET: TEST_RATE_LIMIT_SECRET,
  DEV_PAGES_KEY: TEST_DEV_PAGES_KEY,
};

describe("SEC-01: the VERCEL_TARGET_ENV and VERCEL=1 guard rows (decision table)", () => {
  const productionMessage = (shouldRunBuild("production") as { reason: string }).reason;

  it.each([
    ["production"],
    ["Production"],
    ["PRODUCTION"],
    [" production "],
    ["production\n"],
    ["\tProduction\t"],
  ])("VERCEL_TARGET_ENV=%j is refused with the production message, before any step", (target) => {
    const result = run({ ...VALID, VERCEL_ENV: "preview", VERCEL_TARGET_ENV: target });
    expect(result.code).toBe(1);
    expect(result.started).toEqual([]);
    expect(result.errors).toEqual([productionMessage]);
  });

  it.each([["staging"], ["prod"], ["qa"], ["preview2"], ["pre view"], ["null"], ["0"]])(
    "VERCEL_TARGET_ENV=%j (custom or unknown) is refused, and the value is never echoed",
    (target) => {
      const result = run({ ...VALID, VERCEL_ENV: "preview", VERCEL_TARGET_ENV: target });
      expect(result.code).toBe(1);
      expect(result.started).toEqual([]);
      expect(result.errors.join("\n")).toContain("VERCEL_TARGET_ENV");
      expect(result.errors.join("\n")).not.toContain(`"${target}"`);
      expect(result.errors.join("\n")).not.toContain(`'${target}'`);
    },
  );

  it.each([[undefined], [""], ["   "]])(
    "VERCEL=1 with VERCEL_ENV=%j is refused (the environment cannot be told)",
    (vercelEnv) => {
      const result = run({ ...VALID, VERCEL: "1", VERCEL_ENV: vercelEnv });
      expect(result.code).toBe(1);
      expect(result.started).toEqual([]);
      expect(result.errors.join("\n")).toContain("VERCEL_ENV is missing");
    },
  );

  it('VERCEL=1 with an unset VERCEL_ENV and VERCEL=" 1 " (padded) is also refused', () => {
    expect(decideBuild({ VERCEL: " 1 " }).run).toBe(false);
  });

  it("production wins over everything else: missing database variables and a missing VERCEL_ENV", () => {
    const result = run({ VERCEL: "1", VERCEL_TARGET_ENV: "production" });
    expect(result.errors).toEqual([productionMessage]);
    expect(run({ VERCEL_ENV: "production", VERCEL_TARGET_ENV: "preview" }).errors).toEqual([
      productionMessage,
    ]);
  });

  describe.each([["preview"], ["development"], [undefined], [""]])(
    "VERCEL_ENV=%j with VERCEL unset runs for every harmless VERCEL_TARGET_ENV",
    (vercelEnv) => {
      it.each([[undefined], [""], ["  "], ["preview"], [" Preview "], ["development"]])(
        "VERCEL_TARGET_ENV=%j has no effect",
        (target) => {
          const result = run({ ...VALID, VERCEL_ENV: vercelEnv, VERCEL_TARGET_ENV: target });
          expect(result.code).toBe(0);
          expect(result.started).toEqual(["prisma migrate deploy", "prisma db seed", "next build"]);
        },
      );
    },
  );

  it.each([["0"], [""], [undefined], ["true"]])(
    "a local or CI run (VERCEL=%j, VERCEL_ENV unset) still runs",
    (vercel) => {
      // `true` is not what Vercel sets (it sets `1`), so it does not trigger the missing-variable
      // row; recorded in the round-2 report as an observation, not a defect.
      expect(decideBuild({ VERCEL: vercel }).run).toBe(true);
    },
  );

  it("an explicit preview build on Vercel (VERCEL=1, VERCEL_ENV=preview) runs", () => {
    expect(run({ ...VALID, VERCEL: "1", VERCEL_ENV: "preview" }).code).toBe(0);
  });

  it("the environment check still comes after the guard and stops before any step", () => {
    const result = run({ VERCEL_ENV: "preview" });
    expect(result.code).toBe(1);
    expect(result.started).toEqual([]);
    expect(result.errors.join("\n")).not.toContain(SENTINEL);
  });
});

describe("DEF-003 (round 2): the harness resolves the host the way the driver does", () => {
  it.each([
    [
      "host parameter, upper case value",
      "postgresql://u:p@localhost/db?host=EP-QUIET.example.test",
    ],
    ["host parameter with a list", "postgresql://u:p@localhost/db?host=localhost,ep.example.test"],
    ["host list in the authority", "postgresql://u:p@localhost,ep.example.test/db"],
    [
      "host parameter percent-encoded list",
      "postgresql://u:p@localhost/db?host=localhost%2Cep.example.test",
    ],
    [
      "a unix socket directory in the host parameter",
      "postgresql://u:p@localhost/db?host=/var/run/postgresql",
    ],
    ["a remote IPv4 in hostaddr", "postgresql://u:p@127.0.0.1/db?hostaddr=198.51.100.9"],
    ["a remote IPv6 in hostaddr", "postgresql://u:p@localhost/db?hostaddr=2001:db8::1"],
    [
      "the host parameter given twice, remote last",
      "postgresql://u:p@localhost/db?host=localhost&host=ep.example.test",
    ],
    ["a look-alike local name", "postgresql://u:p@localhost.example.test/db"],
    [
      "a look-alike in the host parameter",
      "postgresql://u:p@localhost/db?host=localhost.example.test",
    ],
    ["not a URL at all", "not a url"],
    ["an empty string", ""],
  ])("refuses %s", (_name, url) => {
    expect(() => {
      assertLocalDatabase(url);
    }).toThrow(/Refusing/);
  });

  it("the refusal message names the reason but never the URL, host or password", () => {
    const url = `postgresql://u:${SENTINEL}@localhost/db?host=ep-private.example.test`;
    let message = "";
    try {
      assertLocalDatabase(url);
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toMatch(/Refusing/);
    expect(message).not.toContain(SENTINEL);
    expect(message).not.toContain("ep-private");
  });

  it.each([
    [
      "the docker-compose URL",
      "postgresql://nutrelia:nutrelia_local_only@localhost:55432/nutrelia",
    ],
    ["IPv4 loopback", "postgresql://u:p@127.0.0.1:5432/db"],
    ["IPv6 loopback", "postgresql://u:p@[::1]:5432/db"],
    [
      "a CI service container with sslmode and connect_timeout",
      "postgresql://u:p@localhost:5432/db?sslmode=disable&connect_timeout=15",
    ],
    ["a local host repeated in hostaddr", "postgresql://u:p@localhost/db?hostaddr=127.0.0.1"],
  ])("still accepts %s", (_name, url) => {
    expect(() => {
      assertLocalDatabase(url);
    }).not.toThrow();
  });
});

// Parity with the real driver: whatever host node-postgres itself would connect to must be one the
// harness accepts only when it is local. When the same parameter is repeated the driver keeps the
// last value, so a URL that ends on a local host really does connect locally (checked here against
// the driver's own ConnectionParameters, not against the harness's own parser).
describe("DEF-003 (round 2): the harness agrees with node-postgres on the host it connects to", () => {
  const requireFromHere = createRequire(import.meta.url);
  const ConnectionParameters = requireFromHere("pg/lib/connection-parameters") as new (
    connectionString: string,
  ) => { host?: string };
  const LOCAL = new Set(["localhost", "127.0.0.1", "::1"]);

  it.each([
    ["postgresql://u:p@localhost/db?host=localhost&host=ep.example.test"],
    ["postgresql://u:p@localhost/db?host=ep.example.test&host=localhost"],
    ["postgresql://u:p@localhost/db?host=ep.example.test"],
    ["postgresql://u:p@ep.example.test/db?host=localhost"],
    ["postgresql://u:p@/db?host=ep.example.test"],
    ["postgresql://u:p@localhost:5432/db"],
    ["postgresql://u:p@[::1]:5432/db"],
  ])("%s", (url) => {
    const driverHost = new ConnectionParameters(url).host ?? "";
    const accepted = (() => {
      try {
        assertLocalDatabase(url);
        return true;
      } catch {
        return false;
      }
    })();
    // The harness may be stricter than the driver (refusing a URL whose URL-host is remote even
    // when a parameter redirects it to localhost) but never looser: accepted implies local driver host.
    if (accepted) expect(LOCAL.has(driverHost)).toBe(true);
    if (!LOCAL.has(driverHost)) expect(accepted).toBe(false);
  });
});
