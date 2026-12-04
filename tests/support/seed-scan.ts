import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

// D-005 / NFR-20: seeds, fixtures and factories are synthetic. Every email address in them must
// be on `example.test` or be a Resend test address on `resend.dev`.

/** Directories whose files are scanned (relative to the repository root). */
export const SCANNED_DIRECTORIES = ["prisma/seed", "tests/fixtures", "tests/factories"] as const;

/** Exact domains only: subdomains and look-alikes are rejected. */
export const ALLOWED_EMAIL_DOMAINS: ReadonlySet<string> = new Set(["example.test", "resend.dev"]);

// local part, `@`, then a dotted domain whose last label is letters. `name@1.2.3`, `name@latest`
// and `@scope/package` are not addresses. A trailing dot stays part of the domain (and fails).
const EMAIL_PATTERN = /[\p{L}\p{N}._%+-]+@((?:[\p{L}\p{N}-]+\.)+\p{L}{2,}\.?)(?![\p{L}\p{N}-])/gu;

/** Addresses in `text` whose domain is not allowed (lower-cased, in order of appearance). */
export function findDisallowedEmails(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(EMAIL_PATTERN)) {
    const domain = (match[1] ?? "").toLowerCase();
    if (!ALLOWED_EMAIL_DOMAINS.has(domain)) found.push(match[0].toLowerCase());
  }
  return found;
}

export interface ScanResult {
  readonly filesExamined: readonly string[];
  readonly offenders: readonly { readonly file: string; readonly address: string }[];
}

function filesUnder(directory: string): string[] {
  let entries: string[];
  try {
    entries = readdirSync(directory);
  } catch {
    return [];
  }
  return entries.flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

/** Scans every file under the given directories of `root`. Reports paths and addresses only. */
export function scanSeedData(
  root: string,
  directories: readonly string[] = SCANNED_DIRECTORIES,
): ScanResult {
  const files = directories.flatMap((directory) => filesUnder(resolve(root, directory)));
  const offenders = files.flatMap((file) =>
    findDisallowedEmails(readFileSync(file, "utf8")).map((address) => ({
      file: relative(root, file).replaceAll("\\", "/"),
      address,
    })),
  );
  return {
    filesExamined: files.map((file) => relative(root, file).replaceAll("\\", "/")),
    offenders,
  };
}
