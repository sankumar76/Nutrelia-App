import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { COMMON_PASSWORDS_FILE } from "@/config/traced-files";

// AUTH-02: a password on the bundled common-password list is refused. The list is a file in the
// repository (`data/auth/README.md` records its source and licence) and is read on the server only:
// no request leaves the process, and the list never reaches the browser.
//
// The file is read at run time, so it must ship with the deployed function. `next.config.ts`
// (`outputFileTracingIncludes`, from `src/config/traced-files.ts`) adds it to each route that sets a password, and
// `scripts/check-build-trace.ts` asserts that after `next build` (architecture section 8).

// The tracer cannot follow a variable here, and that is intended: the file is listed explicitly in
// `outputFileTracingIncludes`, so the comment stops it from tracing the whole project instead.
const LIST_PATH = path.join(/*turbopackIgnore: true*/ process.cwd(), COMMON_PASSWORDS_FILE);

/** Reads one entry per line, lower case, blank lines ignored. Throws when the file cannot be read. */
export async function readCommonPasswords(filePath: string): Promise<ReadonlySet<string>> {
  const text = await readFile(filePath, "utf8");
  const entries = text
    .split(/\r?\n/)
    .map((line) => line.trim().toLowerCase())
    .filter((line) => line !== "");
  if (entries.length === 0) throw new Error("The common-password list is empty.");
  return new Set(entries);
}

let cached: Promise<ReadonlySet<string>> | undefined;

/**
 * The list, read once per process. A failed read is not cached, so the next request tries again
 * (a function that started without the file can never recover, but a transient error can). The
 * caller treats a rejection as "refuse to register": loading fails closed.
 */
function loadList(): Promise<ReadonlySet<string>> {
  cached ??= readCommonPasswords(LIST_PATH).catch((error: unknown) => {
    cached = undefined;
    throw error;
  });
  return cached;
}

/**
 * Whether the password is on the list, ignoring case. Only the whole password is compared: "password"
 * is listed, "xpassword" and " password" are not (passwords are never trimmed).
 */
export async function isCommonPassword(password: string): Promise<boolean> {
  return (await loadList()).has(password.toLowerCase());
}
