import { describe, expect, it, vi } from "vitest";
import { TEST_DEV_PAGES_KEY } from "../../../tests/support/auth-secret";
import { devPagesGateConfig, MIN_DEV_PAGES_KEY_LENGTH } from "../config/dev-pages-config";
import { decideDevPagesAccess, DEV_PAGES_CHALLENGE, isDevPagesPath } from "./dev-pages-gate";

// NUT-98 AC-6 (C46): the pure half of the `/dev/*` key gate. The request-level behaviour (status,
// headers, the real browser prompt) is in e2e/nut-98-dev-gate.spec.ts.

const basic = (user: string, password: string): string =>
  `Basic ${Buffer.from(`${user}:${password}`, "utf8").toString("base64")}`;
const KEY = TEST_DEV_PAGES_KEY;
const hostedWithKey = { key: KEY, hosted: true } as const;
const decide = (
  pathname: string,
  authorization: string | null,
  settings: { key: string | undefined; hosted: boolean } = hostedWithKey,
) => decideDevPagesAccess({ pathname, authorization, ...settings });

describe("isDevPagesPath (AC-6)", () => {
  it.each([
    "/dev",
    "/dev/",
    "/dev/outbox",
    "/dev/outbox/",
    "/DEV/outbox",
    "/Dev/Components",
    "/%64ev/outbox",
    "/%44EV/outbox",
    "/d%65v/outbox",
    "/dev/%6Futbox",
    "/dev//outbox",
    "//dev/outbox",
    "///dev",
    "/dev%2Foutbox",
    "/%2Fdev/outbox",
    "/dev/does-not-exist",
    "/dev/%zz",
    "/%64ev/%zz",
    "/dev/%E0%A4%A",
    "/dev\\outbox",
  ])("gates %s", (pathname) => {
    expect(isDevPagesPath(pathname)).toBe(true);
  });

  it.each([
    "/",
    "/developer",
    "/dev-tools",
    "/devices",
    "/dev_x",
    "/de",
    "/d",
    "/api/live",
    "/login",
    "/register",
    "/diary/2026-12-01",
    "/qa-missing",
    "/x/dev",
    "/%zz/dev/outbox",
    "/dev%00",
    "/dev%20",
    "/dev.",
    "/dev;x=1/outbox",
  ])("does not gate %s", (pathname) => {
    expect(isDevPagesPath(pathname)).toBe(false);
  });

  it("never throws on a malformed percent-encoding (fuzz)", () => {
    let seed = 12345;
    const next = (): number => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed;
    };
    const alphabet = ["%", "%4", "%zz", "/", "dev", "D", "e", "v", "%64", "%E0%A4", "a", "\\"];
    for (let run = 0; run < 1_000; run += 1) {
      const path = Array.from(
        { length: 1 + (next() % 8) },
        () => alphabet[next() % alphabet.length],
      ).join("");
      expect(() => isDevPagesPath(`/${path}`)).not.toThrow();
    }
  });
});

// NUT-98 PRF-01: the gate runs first on every request, so a hostile URL must cost about the same as a
// normal one. The walk decodes raw segments one at a time and stops at the first name.
describe("isDevPagesPath cost (PRF-01)", () => {
  /** The first version of the gate, kept as the reference the walk must agree with. */
  function referencePath(pathname: string): boolean {
    let decoded: string;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      decoded = pathname
        .split("/")
        .map((segment) => {
          try {
            return decodeURIComponent(segment);
          } catch {
            return segment;
          }
        })
        .join("/");
    }
    return (
      decoded
        .split(/[/\\]/)
        .find((segment) => segment !== "")
        ?.toLowerCase() === "dev"
    );
  }

  it("decodes at most one segment, and throws at most once, for a path of 4,000 malformed segments", () => {
    const spy = vi.spyOn(globalThis, "decodeURIComponent");
    try {
      expect(isDevPagesPath("/%".repeat(4_000))).toBe(false);
      expect(spy.mock.calls.length).toBeLessThanOrEqual(1);
      spy.mockClear();
      expect(isDevPagesPath(`/%${"/%".repeat(4_000)}`)).toBe(false);
      expect(spy.mock.calls.length).toBeLessThanOrEqual(1);
      spy.mockClear();
      // A dev path followed by garbage is decided at the first name too.
      expect(isDevPagesPath(`/%64ev${"/%".repeat(4_000)}`)).toBe(true);
      expect(spy.mock.calls.length).toBe(1);
      spy.mockClear();
      // Empty segments and encoded separators cost no decode of the rest.
      expect(isDevPagesPath(`${"/".repeat(5_000)}dev`)).toBe(true);
      expect(spy.mock.calls.length).toBe(1);
    } finally {
      spy.mockRestore();
    }
  });

  it("a long malformed path stays cheap: 200 calls on an 8 KB path in well under a second", () => {
    const path = "/%".repeat(4_096);
    const started = performance.now();
    for (let run = 0; run < 200; run += 1) isDevPagesPath(path);
    // The first version took about 115 ms per call here (200 calls: more than 20 s).
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  it("agrees with the first version on every spelling in a generated corpus", () => {
    let seed = 987_654;
    const next = (): number => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed;
    };
    const alphabet = [
      "%",
      "%4",
      "%zz",
      "/",
      "//",
      "dev",
      "DEV",
      "D",
      "e",
      "v",
      "%64",
      "%64ev",
      "%2F",
      "%2f",
      "%5C",
      "\\",
      "%E0%A4",
      "%C3%A9",
      "a",
      ".",
      "-",
    ];
    for (let run = 0; run < 20_000; run += 1) {
      const path = `/${Array.from({ length: 1 + (next() % 8) }, () => alphabet[next() % alphabet.length]).join("")}`;
      expect(isDevPagesPath(path), path).toBe(referencePath(path));
    }
  });
});

describe("decideDevPagesAccess (AC-6)", () => {
  it("lets a path outside /dev through whatever the key says", () => {
    expect(decide("/diary", null)).toBe("not-gated");
    expect(decide("/developer", "garbage", { key: undefined, hosted: true })).toBe("not-gated");
  });

  describe("with a key set", () => {
    it.each([
      ["x:KEY", basic("x", KEY)],
      ["an empty user", basic("", KEY)],
      ["a long user", basic("anything at all", KEY)],
      ["the key as user", basic(KEY, KEY)],
      ["a lower-case scheme", basic("x", KEY).replace("Basic", "basic")],
      ["an upper-case scheme", basic("x", KEY).replace("Basic", "BASIC")],
    ])("allows the right key with %s", (_label, header) => {
      expect(decide("/dev/outbox", header)).toBe("allowed");
    });

    it("allows a key that holds + / = and : (everything after the first colon is the password)", () => {
      const odd = "ab+cd/ef=gh:ij+kl/mn=op:qr+st/uv=wxyz0123456789";
      expect(decide("/dev/outbox", basic("u", odd), { key: odd, hosted: true })).toBe("allowed");
    });

    it.each([
      ["no header", null],
      ["an empty header", ""],
      ["a bearer token", `Bearer ${KEY}`],
      ["Basic with no value", "Basic"],
      ["Basic with a space only", "Basic "],
      ["Basic with characters outside base64", "Basic !!!"],
      ["a value with no colon", `Basic ${Buffer.from(KEY).toString("base64")}`],
      ["the first character changed", basic("x", `X${KEY.slice(1)}`)],
      ["a middle character changed", basic("x", `${KEY.slice(0, 20)}!${KEY.slice(21)}`)],
      ["the last character changed", basic("x", `${KEY.slice(0, -1)}!`)],
      ["an extra character", basic("x", `${KEY}x`)],
      ["the last character missing", basic("x", KEY.slice(0, -1))],
      ["the key in another case", basic("x", KEY.toUpperCase())],
      ["the key with a NUL", basic("x", `${KEY}\u0000`)],
      ["an empty password", basic("x", "")],
      ["two headers joined", `${basic("x", KEY)}, ${basic("x", KEY)}`],
      ["a trailing space", `${basic("x", KEY)} `],
      ["a leading space", ` ${basic("x", KEY)}`],
      ["two spaces after the scheme", basic("x", KEY).replace("Basic ", "Basic  ")],
    ])("refuses %s", (_label, header) => {
      expect(decide("/dev/outbox", header)).toBe("refused");
    });

    it("refuses every /dev spelling without credentials", () => {
      for (const path of ["/dev", "/DEV/outbox", "/%64ev/outbox", "/dev/does-not-exist"]) {
        expect(decide(path, null)).toBe("refused");
      }
    });

    it("accepts a header just under 1 KiB and refuses one just over it", () => {
      // Base64 grows in steps of 4 characters and "Basic " adds 6, so 1,022 is the longest valid
      // header at or under the limit and 1,026 the shortest over it. The padding is the ignored user part.
      const withLength = (length: number): string => {
        const header = basic("u".repeat(Math.ceil(((length - 6) / 4) * 3) - KEY.length - 1), KEY);
        expect(header.length).toBe(length);
        return header;
      };
      expect(decide("/dev/outbox", withLength(1022))).toBe("allowed");
      expect(decide("/dev/outbox", withLength(1026))).toBe("refused");
    });

    it("refuses a header of 15,000 characters without throwing", () => {
      expect(decide("/dev/outbox", basic("u".repeat(15_000), KEY))).toBe("refused");
    });
  });

  describe("with no key set", () => {
    it("leaves the gate off on a non-hosted environment (local and CI)", () => {
      expect(decide("/dev/outbox", null, { key: undefined, hosted: false })).toBe("allowed");
      expect(decide("/dev/outbox", null, { key: "", hosted: false })).toBe("allowed");
      expect(decide("/dev/outbox", null, { key: "   ", hosted: false })).toBe("allowed");
    });

    it("fails closed on a hosted environment, even with a plausible credential", () => {
      expect(decide("/dev/outbox", null, { key: undefined, hosted: true })).toBe("refused");
      expect(decide("/dev/outbox", basic("x", KEY), { key: undefined, hosted: true })).toBe(
        "refused",
      );
      expect(decide("/dev/outbox", basic("x", ""), { key: "  ", hosted: true })).toBe("refused");
    });
  });

  describe("a key shorter than the schema minimum counts as unset (SEC-01)", () => {
    const short = "k".repeat(MIN_DEV_PAGES_KEY_LENGTH - 1);

    it("fails closed on a hosted environment, even when the password matches the short key", () => {
      expect(decide("/dev/outbox", basic("x", short), { key: short, hosted: true })).toBe(
        "refused",
      );
      expect(decide("/dev/outbox", null, { key: short, hosted: true })).toBe("refused");
    });

    it("leaves the gate off where nobody else can reach the app, like any unset key", () => {
      expect(decide("/dev/outbox", null, { key: short, hosted: false })).toBe("allowed");
    });

    it("enforces a key of exactly the minimum length", () => {
      const exact = "k".repeat(MIN_DEV_PAGES_KEY_LENGTH);
      expect(decide("/dev/outbox", basic("x", exact), { key: exact, hosted: true })).toBe(
        "allowed",
      );
      expect(decide("/dev/outbox", basic("x", short), { key: exact, hosted: true })).toBe(
        "refused",
      );
    });

    it("a key of only spaces is unset even at the minimum length", () => {
      const spaces = " ".repeat(MIN_DEV_PAGES_KEY_LENGTH);
      expect(decide("/dev/outbox", basic("x", spaces), { key: spaces, hosted: true })).toBe(
        "refused",
      );
    });
  });

  it("SEC-02 a Vercel deployment with APP_ENV=local and no key stays shut through the gate config", () => {
    const settings = devPagesGateConfig({ APP_ENV: "local", VERCEL: "1", VERCEL_ENV: "preview" });
    expect(decide("/dev/outbox", null, settings)).toBe("refused");
    expect(decide("/dev/outbox", basic("x", KEY), settings)).toBe("refused");
    // On a developer machine (no VERCEL, or vercel dev) an unset key still leaves the gate off.
    expect(decide("/dev/outbox", null, devPagesGateConfig({ APP_ENV: "local" }))).toBe("allowed");
    const dev = devPagesGateConfig({ APP_ENV: "local", VERCEL: "1", VERCEL_ENV: "development" });
    expect(decide("/dev/outbox", null, dev)).toBe("allowed");
  });

  it("a key set on a non-hosted environment is enforced like anywhere else", () => {
    expect(decide("/dev/outbox", null, { key: KEY, hosted: false })).toBe("refused");
    expect(decide("/dev/outbox", basic("x", KEY), { key: KEY, hosted: false })).toBe("allowed");
  });

  it("exposes the challenge text the 401 carries", () => {
    expect(DEV_PAGES_CHALLENGE).toBe('Basic realm="Nutrelia dev pages", charset="UTF-8"');
  });
});
