import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// The saved session of the `nfr.yml` run: reading it, adding it to the Lighthouse CI config, masking
// it in the log and removing it from the reports. The value is never printed; messages name files.

/** `Cookie: name=value`, the line `e2e/nfr/session.ts` saves and `curl -H @file` reads. */
const HEADER_PATTERN = /^Cookie: ([^=;\s]+)=(\S+)\s*$/;
/** A signed cookie is `token.signature`; the token part is only masked when it is this long. */
const MIN_TOKEN_LENGTH = 16;
const REDACTED = "[redacted]";

export interface SessionCookie {
  readonly name: string;
  readonly value: string;
}

/** Reads the header file. Throws a message that names the file, never its content. */
export function readSessionCookie(headerFile: string): SessionCookie {
  const match = HEADER_PATTERN.exec(readFileSync(headerFile, "utf8"));
  if (match?.[1] === undefined || match[2] === undefined) {
    throw new Error(`${headerFile} does not hold one "Cookie: name=value" line.`);
  }
  return { name: match[1], value: match[2] };
}

function readField(value: unknown, name: string): unknown {
  return typeof value === "object" && value !== null ? Reflect.get(value, name) : undefined;
}

/**
 * The runtime config of the signed-in pass: the committed config plus `extraHeaders` (a JSON string,
 * as Lighthouse CI takes it). `extraHeaders` applies to every URL of a run, hence two passes.
 */
export function withSession(baseConfig: unknown, cookie: SessionCookie): unknown {
  const ci = readField(baseConfig, "ci");
  const collect = readField(ci, "collect");
  if (typeof baseConfig !== "object" || baseConfig === null) {
    throw new Error("The Lighthouse CI config is not a JSON object.");
  }
  if (typeof ci !== "object" || ci === null || typeof collect !== "object" || collect === null) {
    throw new Error("The Lighthouse CI config has no ci.collect section.");
  }
  const settings = readField(collect, "settings");
  const extraHeaders = JSON.stringify({ Cookie: `${cookie.name}=${cookie.value}` });
  return {
    ...baseConfig,
    ci: {
      ...ci,
      collect: {
        ...collect,
        settings: {
          ...(typeof settings === "object" && settings !== null ? settings : {}),
          extraHeaders,
        },
      },
    },
  };
}

function decoded(value: string): string | undefined {
  try {
    return decodeURIComponent(value);
  } catch {
    return undefined;
  }
}

/** The part of a `token.signature` cookie value before the first dot, when it is long enough to be a token. */
function tokenPart(value: string): string | undefined {
  const token = value.split(".", 1)[0];
  return token !== undefined && token !== value && token.length >= MIN_TOKEN_LENGTH
    ? token
    : undefined;
}

/**
 * Every spelling of the session a log or report could hold (SEC-02): the whole value and its token
 * part, each raw, JSON-escaped, URL-encoded and URL-decoded. Longest first, so a form that contains
 * another is replaced whole.
 */
export function secretForms(value: string): string[] {
  const bases = new Set<string>([value]);
  const decodedValue = decoded(value);
  if (decodedValue !== undefined) bases.add(decodedValue);
  for (const base of [...bases]) {
    const token = tokenPart(base);
    if (token !== undefined) bases.add(token);
  }
  const forms = new Set<string>();
  for (const base of bases) {
    forms.add(base);
    forms.add(JSON.stringify(base).slice(1, -1));
    forms.add(encodeURIComponent(base));
  }
  return [...forms].filter((form) => form.length > 0).sort((a, b) => b.length - a.length);
}

/** Replaces every spelling of the session value in `text` with `[redacted]` (exact string match). */
export function redactText(text: string, value: string): string {
  return secretForms(value).reduce((out, form) => out.split(form).join(REDACTED), text);
}

/** True when `text` holds any spelling of the session value. */
export function containsSecret(text: string, value: string): boolean {
  return secretForms(value).some((form) => text.includes(form));
}

/** Every file under `dir`, recursively. */
export function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}

/** Rewrites each file that holds the value, then re-reads them all. Returns the files still holding it. */
export function redactDirectory(dir: string, value: string): string[] {
  for (const file of listFiles(dir)) {
    const text = readFileSync(file, "utf8");
    if (containsSecret(text, value)) writeFileSync(file, redactText(text, value));
  }
  return listFiles(dir).filter((file) => containsSecret(readFileSync(file, "utf8"), value));
}
