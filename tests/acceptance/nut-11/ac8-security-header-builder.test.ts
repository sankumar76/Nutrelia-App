import { describe, expect, it } from "vitest";
import {
  buildContentSecurityPolicy,
  STATIC_SECURITY_HEADERS,
  createNonce,
} from "../../../src/lib/security-headers";

const NONCE = "cXEtZml4ZWQtbm9uY2U=";

/** Splits a CSP into directive name -> source list, so assertions target one directive. */
function directives(csp: string): Record<string, string[]> {
  return Object.fromEntries(
    csp.split(";").map((part) => {
      const [name = "", ...sources] = part.trim().split(/\s+/);
      return [name, sources];
    }),
  );
}

const production = directives(buildContentSecurityPolicy({ nonce: NONCE, isDevelopment: false }));

describe("AC-8: the Content-Security-Policy builder", () => {
  it("AC8-01 script-src carries the nonce and strict-dynamic and has no unsafe-inline or unsafe-eval", () => {
    const scriptSrc = production["script-src"] ?? [];
    expect(scriptSrc).toContain(`'nonce-${NONCE}'`);
    expect(scriptSrc).toContain("'strict-dynamic'");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).not.toContain("'unsafe-eval'");
  });

  it("AC8-02 the framing, plugin, base and form directives are locked down", () => {
    expect(production["default-src"]).toEqual(["'self'"]);
    expect(production["frame-ancestors"]).toEqual(["'none'"]);
    expect(production["object-src"]).toEqual(["'none'"]);
    expect(production["base-uri"]).toEqual(["'self'"]);
    expect(production["form-action"]).toEqual(["'self'"]);
  });

  it("AC8-03 no directive lists a network origin or wildcard (NFR-04)", () => {
    // `style-src-attr` is the one directive with 'unsafe-inline' (ADR-007, NUT-15); it is pinned
    // exactly in the nut-14 CSP tests and still lists no origin.
    for (const [name, sources] of Object.entries(production)) {
      if (name === "style-src-attr") {
        expect(sources, name).toEqual(["'unsafe-inline'"]);
        continue;
      }
      for (const source of sources) {
        expect(source, `${name} source`).not.toMatch(/^(https?:|wss?:|\*)/);
        expect(source, `${name} source`).not.toContain("*");
        expect(source, `${name} source`).toMatch(
          /^('self'|'none'|'strict-dynamic'|'nonce-[^']+'|data:|blob:)$/,
        );
      }
    }
  });

  it("AC8-03 production styles use the nonce rather than unsafe-inline", () => {
    expect(production["style-src"]).toEqual(["'self'", `'nonce-${NONCE}'`]);
  });

  it("AC8-01 development adds unsafe-eval and inline styles only in development mode", () => {
    const development = directives(
      buildContentSecurityPolicy({ nonce: NONCE, isDevelopment: true }),
    );
    expect(development["script-src"]).toContain("'unsafe-eval'");
    expect(development["style-src"]).toContain("'unsafe-inline'");
  });

  it("AC8-04 the header set has CSP, HSTS (>= 1 year, includeSubDomains), nosniff and a strict referrer policy", () => {
    // Since SEC-01 the fixed headers are static; the proxy only adds the per-request CSP.
    const headers = {
      ...STATIC_SECURITY_HEADERS,
      "Content-Security-Policy": buildContentSecurityPolicy({ nonce: NONCE, isDevelopment: false }),
    };
    const maxAge = Number(/max-age=(\d+)/.exec(headers["Strict-Transport-Security"])?.[1]);
    expect(maxAge).toBeGreaterThanOrEqual(31_536_000);
    expect(headers["Strict-Transport-Security"]).toContain("includeSubDomains");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect([
      "no-referrer",
      "same-origin",
      "strict-origin",
      "strict-origin-when-cross-origin",
    ]).toContain(headers["Referrer-Policy"]);
    expect(Object.keys(headers)).not.toContain("Content-Security-Policy-Report-Only");
  });

  it("AC8-06 nonces are unique, URL/base64 safe and carry at least 16 random bytes of source", () => {
    const nonces = new Set(Array.from({ length: 1000 }, () => createNonce()));
    expect(nonces.size).toBe(1000);
    for (const nonce of nonces) {
      expect(nonce).toMatch(/^[A-Za-z0-9+/=]+$/);
      const decoded = atob(nonce);
      // base64 of a v4 UUID string: 36 characters, 122 random bits
      expect(decoded).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    }
  });

  it("AC8-06 a nonce cannot break out of the CSP header (no ; , quote or whitespace)", () => {
    for (let index = 0; index < 200; index += 1) {
      expect(createNonce()).not.toMatch(/[;,'"\s]/);
    }
  });
});
