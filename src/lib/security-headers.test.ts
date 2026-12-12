import { describe, expect, it } from "vitest";
import {
  buildContentSecurityPolicy,
  createNonce,
  STATIC_SECURITY_HEADERS,
} from "./security-headers";

const production = { nonce: "abc123", isDevelopment: false } as const;

function directive(policy: string, name: string): string | undefined {
  return policy.split("; ").find((part) => part.startsWith(`${name} `));
}

describe("security headers (AC-8)", () => {
  it("uses the nonce for scripts and never allows unsafe-inline scripts", () => {
    const script = directive(buildContentSecurityPolicy(production), "script-src");
    expect(script).toContain("'nonce-abc123'");
    expect(script).not.toContain("unsafe-inline");
    expect(script).not.toContain("unsafe-eval");
  });

  it("forbids framing, plugins and foreign base or form targets", () => {
    const policy = buildContentSecurityPolicy(production);
    expect(directive(policy, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(policy, "object-src")).toBe("object-src 'none'");
    expect(directive(policy, "base-uri")).toBe("base-uri 'self'");
    expect(directive(policy, "form-action")).toBe("form-action 'self'");
  });

  it("lists no third-party origin anywhere in the policy (NFR-04)", () => {
    expect(buildContentSecurityPolicy(production)).not.toMatch(/https?:|\*/);
  });

  it("uses a nonce for styles in production", () => {
    const style = directive(buildContentSecurityPolicy(production), "style-src");
    expect(style).toBe("style-src 'self' 'nonce-abc123'");
  });

  it("allows inline style attributes and nothing else inline (ADR-007, NUT-15)", () => {
    for (const isDevelopment of [false, true]) {
      const policy = buildContentSecurityPolicy({ nonce: "abc123", isDevelopment });
      // Exactly one directive, with no nonce or hash (either would switch 'unsafe-inline' off).
      expect(policy.match(/style-src-attr/g)).toHaveLength(1);
      expect(directive(policy, "style-src-attr")).toBe("style-src-attr 'unsafe-inline'");
      expect(policy).not.toContain("style-src-elem");
      expect(directive(policy, "script-src")).not.toContain("unsafe-inline");
    }
    // Production `<style>` elements stay nonce-only.
    expect(directive(buildContentSecurityPolicy(production), "style-src")).not.toContain(
      "unsafe-inline",
    );
  });

  it("relaxes only styles and eval in development", () => {
    const policy = buildContentSecurityPolicy({ nonce: "abc123", isDevelopment: true });
    expect(directive(policy, "script-src")).toContain("'unsafe-eval'");
    expect(directive(policy, "script-src")).not.toContain("unsafe-inline");
    expect(directive(policy, "style-src")).toContain("'unsafe-inline'");
  });

  it("sets the fixed security headers", () => {
    expect(STATIC_SECURITY_HEADERS).toEqual({
      "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "X-Frame-Options": "DENY",
    });
  });

  it("creates a different base64 nonce each time", () => {
    const first = createNonce();
    const second = createNonce();
    expect(first).toMatch(/^[A-Za-z0-9+/=]+$/);
    expect(first).not.toBe(second);
  });
});
