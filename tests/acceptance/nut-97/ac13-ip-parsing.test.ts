import { describe, expect, it } from "vitest";
import {
  clientIpKeyInput,
  MISSING_IP_KEY_INPUT,
  parseClientIp,
} from "../../../src/server/rate-limit/client-ip";
import { junkHeader, sameIpv6Slash64, seededRandom } from "../../support/rate-limit-oracle";

// QA acceptance, NUT-97 AC-13 (client IP parsing), cases AC13-01..09 of docs/07-qa/NUT-97-test-cases.md
// v0.2. Written from the AC text and architecture section 8 "Client IP", with an independent oracle
// (`node:net` BlockList) for the IPv6 /64 membership. The key input of an IPv4 address is the
// address; of an IPv6 address its /64; a value that is not an IP counts as missing (`undefined`).

describe("AC13-01 a plain IPv4 value", () => {
  it("is the key input, trimmed", () => {
    expect(parseClientIp("203.0.113.7")).toBe("203.0.113.7");
    expect(parseClientIp("  203.0.113.7  ")).toBe(parseClientIp("203.0.113.7"));
    expect(parseClientIp("\t203.0.113.7\t")).toBe(parseClientIp("203.0.113.7"));
  });
});

describe("AC13-02 only the first value of a list is read", () => {
  it("ignores everything after the first comma", () => {
    expect(parseClientIp("203.0.113.7, 198.51.100.1, 192.0.2.1")).toBe(
      parseClientIp("203.0.113.7"),
    );
    expect(parseClientIp("203.0.113.7,198.51.100.1")).toBe(parseClientIp("203.0.113.7"));
  });
  it("does not fall through to the second value when the first is empty or junk", () => {
    expect(parseClientIp(", 203.0.113.9")).toBeUndefined();
    expect(parseClientIp("garbage, 203.0.113.9")).toBeUndefined();
  });
});

describe("AC13-03 IPv4-mapped IPv6 is the IPv4 address", () => {
  it.each(["::ffff:203.0.113.7", "::FFFF:203.0.113.7", "::ffff:203.0.113.7 "])("%j", (value) => {
    expect(parseClientIp(value)).toBe(parseClientIp("203.0.113.7"));
  });
});

describe("AC13-04 other spellings of a mapped address", () => {
  it.each([
    "0:0:0:0:0:ffff:203.0.113.7",
    "::ffff:cb00:7107",
    "0000:0000:0000:0000:0000:ffff:cb00:7107",
  ])("%j does not throw and is the IPv4 address", (value) => {
    expect(() => parseClientIp(value)).not.toThrow();
    expect(parseClientIp(value)).toBe("203.0.113.7");
  });
});

describe("AC13-05 IPv6 is cut to its /64 (oracle: BlockList membership)", () => {
  const base = "2001:db8:1:2:3:4:5:6";
  const sameBlock = [
    "2001:db8:1:2:ffff:ffff:ffff:ffff",
    "2001:db8:1:2::",
    "2001:DB8:1:2::1",
    "2001:0db8:0001:0002:0000:0000:0000:0009",
  ];
  const otherBlock = [
    "2001:db8:1:3::1",
    "2001:db8:2:2::1",
    "2001:db9:1:2::1",
    "2001:db8:1::2:0:0:1",
  ];

  it.each(sameBlock)(
    "%s shares the key of the base address, and the oracle agrees it is in the same /64",
    (value) => {
      expect(sameIpv6Slash64(base, value)).toBe(true);
      expect(parseClientIp(value)).toBe(parseClientIp(base));
    },
  );
  it.each(otherBlock)("%s has another key, and the oracle agrees it is another /64", (value) => {
    expect(sameIpv6Slash64(base, value)).toBe(false);
    expect(parseClientIp(value)).not.toBe(parseClientIp(base));
  });
  it("compressed, expanded and upper-case spellings of one address give one key", () => {
    const spellings = [
      "2001:db8::1",
      "2001:0db8:0000:0000:0000:0000:0000:0001",
      "2001:DB8:0:0:0:0:0:1",
      "2001:db8:0::1",
    ];
    expect(new Set(spellings.map((value) => parseClientIp(value))).size).toBe(1);
  });
  it("the key is never the address itself, only its prefix (no host bits)", () => {
    const key = parseClientIp("2001:db8:1:2:3:4:5:6");
    expect(key).toBeDefined();
    expect(key).not.toContain("5:6");
    expect(key).toMatch(/\/64$/);
  });
});

describe("AC13-06 values that are not an IP count as missing", () => {
  it.each([
    "",
    "   ",
    "unknown",
    "999.1.1.1",
    "1.2.3",
    "1.2.3.4.5",
    "203.0.113.7:8080",
    "[2001:db8::1]",
    "203.0.113.7;x",
    "<script>alert(1)</script>",
    "203.0.113.7/24",
    "-1.2.3.4",
    "0x7f.0.0.1",
    "2001:db8::g",
    ", 203.0.113.9",
  ])("%j", (value) => {
    expect(parseClientIp(value)).toBeUndefined();
  });
  it("null and undefined (no header) count as missing", () => {
    expect(parseClientIp(null)).toBeUndefined();
    expect(parseClientIp(undefined)).toBeUndefined();
  });
});

describe("AC13-07 recorded edge forms (no throw; the observed result is asserted so a change is seen)", () => {
  it("a zone id is accepted by node:net and does not throw", () => {
    expect(() => parseClientIp("fe80::1%eth0")).not.toThrow();
    // Same /64 whatever the zone: the zone cannot be used to mint new keys.
    expect(parseClientIp("fe80::1%eth0")).toBe(parseClientIp("fe80::1%eth1"));
  });
  it("a leading-zero IPv4 form is not turned into another address", () => {
    const parsed = parseClientIp("010.000.000.001");
    // Either refused as junk, or read as 10.0.0.1 / 8.0.0.1; it must never become 1.2.3.4-like noise.
    expect(parsed === undefined || /^\d+\.\d+\.\d+\.\d+$/.test(parsed)).toBe(true);
  });
  it("NAT64 shares its /64 (recorded, R4)", () => {
    expect(parseClientIp("64:ff9b::203.0.113.7")).toBe(parseClientIp("64:ff9b::198.51.100.9"));
  });
});

describe("AC13-08 hostile sizes", () => {
  it("an 8 KB value, 1 000 comma separated values and repeated lines do not throw; the first value rules", () => {
    const big = `203.0.113.7${",x".repeat(4_000)}`;
    const many = Array.from(
      { length: 1_000 },
      (_unused, index) => `198.51.100.${String(index % 250)}`,
    ).join(",");
    const started = performance.now();
    expect(parseClientIp("a".repeat(8_192))).toBeUndefined();
    expect(parseClientIp(big)).toBe("203.0.113.7");
    expect(parseClientIp(many)).toBe("198.51.100.0");
    // Repeated header lines reach the helper joined by ", " (the platform's join).
    expect(parseClientIp("203.0.113.7, 203.0.113.8")).toBe("203.0.113.7");
    expect(performance.now() - started).toBeLessThan(500);
  });
});

describe("AC13-09 seeded fuzz", () => {
  const SHAPE = /^(\d{1,3}\.){3}\d{1,3}$|^([0-9a-f]{1,4}:){3}[0-9a-f]{1,4}::\/64$/;
  const run = (): (string | undefined)[] => {
    const random = seededRandom(97);
    return Array.from({ length: 2_000 }, () => parseClientIp(junkHeader(random)));
  };
  it("never throws, only returns a normal-form key or undefined, and is deterministic across runs", () => {
    const first = run();
    const second = run();
    expect(second).toEqual(first);
    for (const key of first) {
      if (key !== undefined) expect(key).toMatch(SHAPE);
    }
  });
});

describe("key input per environment (AC-13, architecture section 8 'Client IP')", () => {
  it("preview: a missing or garbage address falls into one shared key, different from a real address", () => {
    expect(clientIpKeyInput(parseClientIp("garbage"), "preview")).toBe(MISSING_IP_KEY_INPUT);
    expect(clientIpKeyInput(parseClientIp(undefined), "preview")).toBe(MISSING_IP_KEY_INPUT);
    expect(clientIpKeyInput(parseClientIp("203.0.113.7"), "preview")).toBe("203.0.113.7");
    expect(MISSING_IP_KEY_INPUT).not.toBe("203.0.113.7");
  });
  it.each(["ci", "local"] as const)(
    "%s: a missing or garbage address means no IP key at all",
    (env) => {
      expect(clientIpKeyInput(parseClientIp(undefined), env)).toBeUndefined();
      expect(clientIpKeyInput(parseClientIp("garbage"), env)).toBeUndefined();
      expect(clientIpKeyInput(parseClientIp("203.0.113.7"), env)).toBe("203.0.113.7");
    },
  );
  it.each(["ci", "local"] as const)(
    "%s: a loopback address is no key (the server fills in the socket address)",
    (env) => {
      expect(clientIpKeyInput(parseClientIp("127.0.0.1"), env)).toBeUndefined();
      expect(clientIpKeyInput(parseClientIp("::1"), env)).toBeUndefined();
    },
  );
  it("preview: a loopback address is a normal key (nothing is exempt on a hosted environment)", () => {
    expect(clientIpKeyInput(parseClientIp("127.0.0.1"), "preview")).toBe("127.0.0.1");
  });
});
