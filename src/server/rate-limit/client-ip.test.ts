import { describe, expect, it } from "vitest";
import { clientIpKeyInput, MISSING_IP_KEY_INPUT, parseClientIp } from "./client-ip";

describe("parseClientIp (NUT-97 AC-13)", () => {
  it.each([
    ["203.0.113.7", "203.0.113.7"],
    ["  203.0.113.7  ", "203.0.113.7"],
    ["203.0.113.7, 198.51.100.1, 192.0.2.4", "203.0.113.7"],
    ["203.0.113.7,198.51.100.1", "203.0.113.7"],
  ])("takes the first value, trimmed: %j", (header, expected) => {
    expect(parseClientIp(header)).toBe(expected);
  });

  it("counts an IPv4-mapped IPv6 address as its IPv4 address, in dotted and hex form", () => {
    expect(parseClientIp("::ffff:203.0.113.7")).toBe("203.0.113.7");
    expect(parseClientIp("::FFFF:203.0.113.7")).toBe("203.0.113.7");
    expect(parseClientIp("::ffff:cb00:7107")).toBe("203.0.113.7");
    expect(parseClientIp("0:0:0:0:0:ffff:cb00:7107")).toBe("203.0.113.7");
  });

  it("cuts IPv6 to its /64 prefix, so one host holding a whole /64 is one key", () => {
    const a = parseClientIp("2001:db8:1:2:aaaa:bbbb:cccc:dddd");
    const b = parseClientIp("2001:db8:1:2::1");
    const c = parseClientIp("2001:0DB8:0001:0002:0000:0000:0000:0001");
    expect(a).toBe("2001:db8:1:2::/64");
    expect(b).toBe(a);
    expect(c).toBe(a);
    expect(parseClientIp("2001:db8:1:3::1")).not.toBe(a);
  });

  it("handles a compressed prefix and the unspecified and loopback forms", () => {
    expect(parseClientIp("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(parseClientIp("::1")).toBe("0:0:0:0::/64");
    expect(parseClientIp("::")).toBe("0:0:0:0::/64");
  });

  it("drops a zone identifier before reducing", () => {
    expect(parseClientIp("fe80::1%eth0")).toBe("fe80:0:0:0::/64");
  });

  it.each([
    [null],
    [undefined],
    [""],
    ["   "],
    [","],
    ["unknown"],
    ["not an ip"],
    ["203.0.113.7:8080"],
    ["[2001:db8::1]"],
    ["2001:db8::1::2"],
    ["999.1.1.1"],
    ["203.0.113"],
    ["1.2.3.4.5"],
    ["<script>"],
    ["::ffff:999.1.1.1"],
  ])("counts a value that is not an IP as missing: %j", (header) => {
    expect(parseClientIp(header)).toBeUndefined();
  });

  it("looks only at the first value: a good second value does not rescue a bad first one", () => {
    expect(parseClientIp("unknown, 203.0.113.7")).toBeUndefined();
  });
});

describe("clientIpKeyInput (NUT-97 AC-13)", () => {
  it("passes a parsed address through on every environment", () => {
    expect(clientIpKeyInput("203.0.113.7", "local")).toBe("203.0.113.7");
    expect(clientIpKeyInput("203.0.113.7", "ci")).toBe("203.0.113.7");
    expect(clientIpKeyInput("203.0.113.7", "preview")).toBe("203.0.113.7");
  });

  it("gives no IP key for a loopback address on local and ci, the address the Next server fills in itself", () => {
    for (const env of ["local", "ci"] as const) {
      expect(clientIpKeyInput("127.0.0.1", env)).toBeUndefined();
      expect(clientIpKeyInput("127.1.2.3", env)).toBeUndefined();
      expect(clientIpKeyInput(parseClientIp("::1"), env)).toBeUndefined();
      expect(clientIpKeyInput(parseClientIp("::ffff:127.0.0.1"), env)).toBeUndefined();
    }
  });

  it("keeps a loopback address as a normal key on the preview, and other private ranges everywhere", () => {
    expect(clientIpKeyInput("127.0.0.1", "preview")).toBe("127.0.0.1");
    expect(clientIpKeyInput("10.0.0.5", "ci")).toBe("10.0.0.5");
    expect(clientIpKeyInput("198.18.4.4", "local")).toBe("198.18.4.4");
  });

  it("gives no IP key when the address is missing on local and ci", () => {
    expect(clientIpKeyInput(undefined, "local")).toBeUndefined();
    expect(clientIpKeyInput(undefined, "ci")).toBeUndefined();
  });

  it("falls into one shared key when the address is missing on preview (fail closed)", () => {
    expect(clientIpKeyInput(undefined, "preview")).toBe(MISSING_IP_KEY_INPUT);
  });

  it("keeps the shared key distinct from any real address", () => {
    expect(parseClientIp(MISSING_IP_KEY_INPUT)).toBeUndefined();
  });
});
