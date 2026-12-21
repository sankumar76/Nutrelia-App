import { BlockList, isIP } from "node:net";
import { createHmac } from "node:crypto";

// QA oracle for NUT-97. It imports nothing from `src/server/rate-limit/`, so a wrong helper cannot
// make both sides agree. Three independent pieces: the key digest recomputed from the documented
// input (keys.ts header comment, QA-OQ-3), IPv6 /64 membership through `node:net` BlockList, and a
// seeded generator of junk header values.

/** HMAC-SHA256 hex of `${keyType}\0${space}\0${value}` keyed with the secret (QA-OQ-3 answer). */
export function oracleKeyHash(
  secret: string,
  keyType: string,
  space: string,
  value: string,
): string {
  return createHmac("sha256", secret).update(`${keyType}\0${space}\0${value}`).digest("hex");
}

/** True when `address` is inside the /64 that contains `base` (both IPv6, no zone). */
export function sameIpv6Slash64(base: string, address: string): boolean {
  if (isIP(base) !== 6 || isIP(address) !== 6) return false;
  const list = new BlockList();
  list.addSubnet(base, 64, "ipv6");
  return list.check(address, "ipv6");
}

/** Small deterministic generator (mulberry32), so a fuzz failure is reproducible from its seed. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const JUNK_ALPHABET = "0123456789abcdefABCDEF:.,;[]%/ \t<>\"'\\-_xyz\u00e9\u0661\u200b";

/** A header-like string of up to `maxLength` characters made of address-ish and hostile characters. */
export function junkHeader(random: () => number, maxLength = 60): string {
  const length = Math.floor(random() * maxLength);
  let text = "";
  for (let index = 0; index < length; index += 1) {
    text += JUNK_ALPHABET[Math.floor(random() * JUNK_ALPHABET.length)] ?? "";
  }
  return text;
}
