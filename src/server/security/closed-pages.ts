import { isDevPageEnv, isMailboxOpen } from "@/server/config/dev-pages-config";
import { DIARY_ROOT, isValidDateParam } from "@/lib/dates";

// Which of the app's own addresses must answer 404 (NUT-153 AC-9, architecture section 8 "Closed
// pages"). The proxy asks, because the status of a response is fixed before the page streams: a
// `notFound()` thrown during the render left an empty server document (DEF-011) and a 200 for an RSC
// request (DEF-016). The pages keep their own gate as a second layer; both read the same rules.

const DEV_PAGE_PATHS: ReadonlySet<string> = new Set(["/dev/components", "/dev/fail"]);
const OUTBOX_PATH = "/dev/outbox";
const DIARY_DAY = new RegExp(`^${DIARY_ROOT}/([^/]+)$`);

/**
 * True for a developer page that is closed in this environment. The match uses the percent-decoded
 * path, so an encoded spelling of a closed page is closed too. `pathname` must be valid
 * percent-encoding (the proxy checks that first) and `env` is the raw environment.
 */
export function isClosedDevPage(
  pathname: string,
  env: Readonly<Record<string, string | undefined>>,
): boolean {
  const path = decodeURIComponent(pathname);
  if (path === OUTBOX_PATH) {
    return !isMailboxOpen({ APP_ENV: env["APP_ENV"], EMAIL_TRANSPORT: env["EMAIL_TRANSPORT"] });
  }
  return DEV_PAGE_PATHS.has(path) && !isDevPageEnv(env["APP_ENV"]);
}

/**
 * True for a Diary address whose day is not a real calendar date. `pathname` is as requested (still
 * percent-encoded, like the page's own route parameter).
 */
export function isBadDiaryDay(pathname: string): boolean {
  const day = DIARY_DAY.exec(pathname)?.[1];
  return day !== undefined && !isValidDateParam(day);
}
