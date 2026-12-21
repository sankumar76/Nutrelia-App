import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import messages from "../../../src/messages/en.json";
import { DEV_ROUTES } from "../../../e2e/dev-routes";
import { ROOT, readText } from "../../support/files";

// QA acceptance, NUT-98 source scans (docs/07-qa/NUT-98-test-cases.md): AC1-35, AC1-36 (one predicate, no
// second domain list), AC2-18 (the failure key has a text), AC4-21, AC4-22 (copy in en.json, no HTML),
// AC5-08 (query builder purge), AC5-14, AC5-18 (README lines), AC6-13 (gate first in the proxy, no direct
// APP_ENV read), AC6-21 (QA twin of the route-list guard). Scans prove a rule is kept, not that a
// behaviour works; the integration and e2e specs do that.

function walk(directory: string, accept: (path: string) => boolean): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(join(ROOT, directory))) {
    const path = join(directory, entry).replaceAll("\\", "/");
    if (statSync(join(ROOT, path)).isDirectory()) found.push(...walk(path, accept));
    else if (accept(path)) found.push(path);
  }
  return found;
}
const isProduction = (path: string): boolean =>
  /\.(ts|tsx)$/.test(path) && !/\.test\.(ts|tsx)$/.test(path);
const SRC = walk("src", isProduction).filter((path) => !path.startsWith("src/generated/"));
const stripComments = (text: string): string =>
  text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("NUT-98 one predicate, no second domain list (AC1-35, AC1-36)", () => {
  it("AC1-35 the reserved domain list and the sink domain exist only in email-policy.ts", () => {
    const holders = SRC.filter((path) =>
      /["'`](?:example\.(?:net|org)|resend\.dev)["'`]/.test(stripComments(readText(path))),
    );
    expect(holders).toEqual(["src/server/email/email-policy.ts"]);
  });

  it("AC1-36 the predicate is defined once and called by the sender, the register service and the mailbox page", () => {
    const definitions = SRC.filter((path) =>
      /function isSyntheticRecipient\b/.test(readText(path)),
    );
    expect(definitions).toEqual(["src/server/email/email-policy.ts"]);
    const callers = SRC.filter((path) =>
      /isSyntheticRecipient\(/.test(stripComments(readText(path))),
    ).filter((path) => path !== "src/server/email/email-policy.ts");
    expect(callers.toSorted()).toEqual([
      "src/server/email/create-email-sender.ts",
      "src/server/services/auth-service.ts",
      "src/server/services/outbox.ts",
    ]);
  });

  it("AC4-21 no client file (components, app, hooks) imports the email policy or the email module", () => {
    const offenders = SRC.filter(
      (path) => path.startsWith("src/components/") || path.startsWith("src/hooks/"),
    ).filter((path) => /@\/server\/email|email-policy/.test(readText(path)));
    expect(offenders).toEqual([]);
  });

  it("AC4-22 the register check is keyed on APP_ENV === 'preview' only (A-1: a later 'production' value stays unaffected)", () => {
    const text = stripComments(readText("src/server/services/auth-service.ts"));
    expect(text).toMatch(/APP_ENV === "preview"/);
    expect(text).not.toMatch(/APP_ENV !== "(?:local|ci)"/);
  });
});

describe("NUT-98 the copy (AC-4, AC2-18)", () => {
  const COPY =
    "This is a test version of Nutrelia, so it only accepts test email addresses, such as name@example.com. We have not saved your address.";
  it("AC4-21 the register message is the exact AC-4 text, one plain string, no HTML or markup", () => {
    expect(messages.Auth.register.errors.previewEmail).toBe(COPY);
    expect(COPY).not.toMatch(/[<>&{}]/);
  });
  it("AC2-18 the sender's failure key resolves to a text (Email.recipientNotAllowed)", () => {
    const text = (messages as { Email: Record<string, unknown> }).Email["recipientNotAllowed"];
    expect(typeof text).toBe("string");
    expect(String(text).length).toBeGreaterThan(10);
    expect(String(text)).not.toMatch(/[<>{}]/);
  });
  it("AC4-22 the message is used by the register action only, by key", () => {
    const users = SRC.filter((path) => /previewEmail/.test(readText(path)));
    expect(users).toEqual(["src/actions/auth.ts"]);
  });
});

describe("NUT-98 retention (AC-5)", () => {
  const repository = stripComments(readText("src/server/repositories/email-outbox.ts"));
  it("AC5-08 the purge is the query builder: deleteMany with a strict lt, no raw SQL", () => {
    expect(repository).toMatch(/emailOutbox\.deleteMany\(/);
    expect(repository).toMatch(/createdAt:\s*\{\s*lt:/);
    expect(repository).not.toMatch(/\$(?:query|execute)Raw|Prisma\.sql|::timestamptz|\bDELETE\b/);
  });
  it("AC5-08 the day count and the clock are validated before the database is touched", () => {
    const body = repository.slice(repository.indexOf("deleteOutboxOlderThan"));
    expect(body.indexOf("Number.isSafeInteger")).toBeGreaterThan(-1);
    expect(body.indexOf("Number.isSafeInteger")).toBeLessThan(body.indexOf("deleteMany"));
  });
  it("AC5-10 the write path purges after the insert, and nothing else calls the purge", () => {
    const callers = SRC.filter((path) => /deleteOutboxOlderThan\(/.test(readText(path))).filter(
      (path) => path !== "src/server/repositories/email-outbox.ts",
    );
    expect(callers).toEqual(["src/server/services/email.ts"]);
    const text = stripComments(readText("src/server/services/email.ts"));
    expect(text.indexOf("deleteOutboxOlderThan(")).toBeGreaterThan(text.indexOf("insert"));
  });
});

describe("NUT-98 documentation (AC5-14, AC5-18)", () => {
  const readme = readText("README.md");
  it("AC5-14 the README carries the SEC-05 line and names both variables", () => {
    expect(readme).toMatch(/Never set `RESEND_DEBUG` or `RESEND_BASE_URL` on the preview/);
    expect(readme).toMatch(/SEC-05/);
  });
  it("AC5-18 the README documents DEV_PAGES_KEY (required on the preview, 43 characters, user part ignored) and no key value", () => {
    expect(readme).toMatch(/DEV_PAGES_KEY/);
    expect(readme).toMatch(/at least 43/);
    expect(readme).not.toMatch(/DEV_PAGES_KEY\s*=\s*\S{8,}/);
  });
});

describe("NUT-98 the key gate in the proxy (AC6-13)", () => {
  const proxy = stripComments(readText("src/proxy.ts"));
  it("AC6-13 the gate decision comes before the percent-encoding rewrite and before any response is built", () => {
    const gate = proxy.indexOf("decideDevPagesAccess(");
    expect(gate).toBeGreaterThan(-1);
    expect(gate).toBeLessThan(proxy.indexOf("hasMalformedPercentEncoding("));
    expect(gate).toBeLessThan(proxy.indexOf("NextResponse.next("));
    expect(gate).toBeLessThan(proxy.indexOf("NextResponse.rewrite("));
  });
  it("AC6-13 the proxy reads APP_ENV and the key through devPagesGateConfig only", () => {
    expect(proxy).not.toMatch(/APP_ENV/);
    expect(proxy).not.toMatch(/DEV_PAGES_KEY/);
    expect(proxy).toMatch(/devPagesGateConfig\(process\.env\)/);
  });
  it("AC6-13 the matcher has no `missing` or `has` clause that a request header could use to skip the gate", () => {
    const matcher = proxy.slice(proxy.indexOf("export const config"));
    expect(matcher).not.toMatch(/\bmissing\b|\bhas\b/);
  });
  it("AC6-13 the key is never logged or placed in a response in the gate or the proxy", () => {
    for (const path of ["src/proxy.ts", "src/server/security/dev-pages-gate.ts"]) {
      expect(stripComments(readText(path)), path).not.toMatch(
        /console\.|logError|logEvent|JSON\.stringify/,
      );
    }
  });
});

describe("NUT-98 the /dev route list (AC6-21, QA twin of the developer's guard)", () => {
  it("AC6-21 every directory under src/app/dev that holds a page is on the e2e route list, and the list holds nothing else", () => {
    const pages = walk("src/app/dev", (path) => /\/page\.tsx$/.test(path)).map((path) =>
      path.replace("src/app", "").replace("/page.tsx", ""),
    );
    expect(pages.toSorted()).toEqual([...DEV_ROUTES].toSorted());
  });
});
