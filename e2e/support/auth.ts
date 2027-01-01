import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { waitForAppReady } from "./app-ready";
import { devPagesHeaders } from "./dev-pages-key";
import { clearLoginAttemptsOf, markEmailVerified } from "./db";

// Shared by the signed-in specs. The session of every spec except the guest ones comes from
// `global-setup.ts`, which registers one user through the real form and saves its cookies here.

/** Where the setup project saves the signed-in browser state (gitignored). */
export const AUTH_STATE_PATH = "playwright/.auth/user.json";

/** The environment variable that carries the setup user's User ID to the specs. */
const SETUP_USERNAME_ENV = "E2E_SETUP_USERNAME";
const SESSION_COOKIE = "better-auth.session_token";

/** Called by `global-setup.ts`: remembers the User ID the shared session belongs to. */
export function rememberSetupUsername(username: string): void {
  process.env[SETUP_USERNAME_ENV] = username;
}

/** The User ID the shared signed-in session belongs to (shown in the app shell's user card). */
export function setupUsername(): string {
  const username = process.env[SETUP_USERNAME_ENV];
  if (username === undefined) throw new Error("global-setup has not run: no setup user.");
  return username;
}

/** The cookies of the saved signed-in state, checked for shape (a corrupt file fails with its path). */
function savedCookies(): { name: string; value: string }[] {
  const state: unknown = JSON.parse(readFileSync(AUTH_STATE_PATH, "utf8"));
  const cookies: unknown =
    typeof state === "object" && state !== null ? Reflect.get(state, "cookies") : undefined;
  if (!Array.isArray(cookies)) throw new Error(`${AUTH_STATE_PATH} holds no cookie list`);
  return cookies.flatMap((cookie: unknown) => {
    const name: unknown =
      typeof cookie === "object" && cookie !== null ? Reflect.get(cookie, "name") : undefined;
    const value: unknown =
      typeof cookie === "object" && cookie !== null ? Reflect.get(cookie, "value") : undefined;
    return typeof name === "string" && typeof value === "string" ? [{ name, value }] : [];
  });
}

/** The shared session cookie of the saved state. */
function savedSession(): { name: string; value: string } {
  const session = savedCookies().find((cookie) => cookie.name === SESSION_COOKIE);
  if (session === undefined) throw new Error("The saved state has no session cookie.");
  return session;
}

/**
 * A `Cookie` header value with the shared session cookie plus `extra`. A `cookie` header passed to
 * `request.get` replaces the jar's cookies, so a spec that sends its own cookie adds the session.
 */
export function cookieWithSession(extra: string): string {
  const session = savedSession();
  return `${session.name}=${session.value}; ${extra}`;
}

/**
 * Lets a context be signed in on a server run with APP_ENV=preview. A preview always sets its
 * session cookie `Secure` with the `__Secure-` prefix (SEC-02), even when the e2e server listens on
 * plain http://localhost, so the shared (unprefixed) session needs a prefixed twin. Chromium and
 * Firefox accept a Secure cookie on localhost. The main server ignores the twin. It also sends the
 * e2e `DEV_PAGES_KEY` as HTTP Basic, which the preview needs for every `/dev/*` page (NUT-98 AC-6).
 */
export async function addPreviewSession(context: BrowserContext): Promise<void> {
  await context.setExtraHTTPHeaders(devPagesHeaders());
  const session = savedSession();
  await context.addCookies([
    {
      name: `__Secure-${SESSION_COOKIE}`,
      value: session.value,
      domain: "localhost",
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
}

/**
 * Signs a context in on the preview server at `origin`, on any engine (NUT-153 AC-11, C52). WebKit
 * neither stores nor sends a `Secure` cookie on plain http://localhost, so there the test adds the
 * session to every request with `route.fetch` / `route.fulfill` and the browser never holds it. The
 * other engines keep the real cookie of `addPreviewSession`.
 */
export async function signInToPreview(
  context: BrowserContext,
  origin: string,
  browserName: string,
): Promise<void> {
  if (browserName !== "webkit") {
    await addPreviewSession(context);
    return;
  }
  await context.setExtraHTTPHeaders(devPagesHeaders());
  const session = `__Secure-${SESSION_COOKIE}=${savedSession().value}`;
  await context.route(`${origin}/**`, async (route) => {
    const headers = await route.request().allHeaders();
    const own = headers["cookie"];
    const cookie = own === undefined ? session : `${own}; ${session}`;
    await route.fulfill({ response: await route.fetch({ headers: { ...headers, cookie } }) });
  });
}

/** Cookies other than the shared session (specs that count or inspect the app's own cookies). */
export function withoutSession<T extends { readonly name: string }>(cookies: readonly T[]): T[] {
  return cookies.filter((cookie) => cookie.name !== SESSION_COOKIE);
}

/** The register form's own alert; Next's route announcer is also `role="alert"`. */
export function formAlert(page: Page): Locator {
  return page.locator('[data-slot="alert"][role="alert"]');
}

/** A browser state with no cookies: a guest, whatever the project's default state is. */
export const GUEST_STATE = { cookies: [], origins: [] };

/** A password that is long, mixed and not on the common list. Test data only. */
export const STRONG_PASSWORD = "Tr0ub4dor&3 horse";

export interface Credentials {
  readonly username: string;
  readonly email: string;
  /** `YYYY-MM-DD`, typed into the native date field. */
  readonly dateOfBirth: string;
  readonly password: string;
}

/**
 * A date of birth `years` years before today, as `YYYY-MM-DD`. Computed from the clock, never a
 * fixed year, so the cases keep their meaning as time passes (NUT-19). A 29 February clamps to the
 * 28th so the result is a real date in every year. Synthetic data only.
 */
export function dateOfBirthYearsAgo(years: number, extraDays = 0, now: Date = new Date()): string {
  const day = Math.min(now.getUTCDate(), 28);
  const date = new Date(Date.UTC(now.getUTCFullYear() - years, now.getUTCMonth(), day + extraDays));
  return date.toISOString().slice(0, 10);
}

/** An adult date of birth for the happy path: 30 years ago. */
export const ADULT_DATE_OF_BIRTH = (): string => dateOfBirthYearsAgo(30);

/** A User ID and email nobody has used. `example.test` never receives mail. */
export function uniqueCredentials(prefix = "e2e"): Credentials {
  const id = randomBytes(5).toString("hex");
  return {
    username: `${prefix}_${id}`,
    email: `${prefix}.${id}@example.test`,
    dateOfBirth: ADULT_DATE_OF_BIRTH(),
    password: STRONG_PASSWORD,
  };
}

/** Opens /register and waits until the form is interactive. */
export async function openRegister(page: Page): Promise<void> {
  await page.goto("/register");
  await waitForAppReady(page);
}

/** Fills the four fields by their labels, as a person would. */
export async function fillRegisterForm(page: Page, credentials: Credentials): Promise<void> {
  await page.getByLabel("User ID").fill(credentials.username);
  await page.getByLabel("Email").fill(credentials.email);
  await page.getByLabel("Date of birth").fill(credentials.dateOfBirth);
  await page.getByLabel("Password", { exact: true }).fill(credentials.password);
}

/** Waits for SCR-03, which replaces the form at /register after every accepted sign-up (NUT-117). */
export async function expectCheckEmail(page: Page): Promise<void> {
  await expect(
    page.getByRole("heading", { level: 1, name: "Check your email", exact: true }),
  ).toBeVisible({ timeout: 20_000 });
}

/** Registers through the real page and waits for Check your email. Sign-up signs nobody in. */
export async function signUpThroughForm(page: Page, credentials: Credentials): Promise<void> {
  await openRegister(page);
  await fillRegisterForm(page, credentials);
  await page.getByRole("button", { name: "Create account" }).click();
  await expectCheckEmail(page);
}

/**
 * A verified, signed-in person on the Diary: signs up through the real page, confirms the address
 * in the database (the mail link has its own specs) and logs in through the real page.
 */
export async function registerThroughForm(page: Page, credentials: Credentials): Promise<void> {
  await signUpThroughForm(page, credentials);
  await markEmailVerified(credentials.email);
  await loginThroughForm(page, credentials.username, credentials.password);
  // Specs that count the account's log-in attempts start from none, not from this set-up log-in.
  await clearLoginAttemptsOf(credentials.username);
}

/** Opens /login (optionally with a `next` value, typed as given) and waits until the form is interactive. */
export async function openLogin(page: Page, next?: string): Promise<void> {
  await page.goto(next === undefined ? "/login" : `/login?next=${next}`);
  await waitForAppReady(page);
}

/** Fills the log-in form by its labels, as a person would. */
export async function fillLoginForm(
  page: Page,
  identifier: string,
  password: string,
): Promise<void> {
  await page.getByLabel("User ID or email").fill(identifier);
  await page.getByLabel("Password", { exact: true }).fill(password);
}

/** Logs in through the real page and waits for today's Diary. */
export async function loginThroughForm(
  page: Page,
  identifier: string,
  password: string,
): Promise<void> {
  await openLogin(page);
  await fillLoginForm(page, identifier, password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/);
}

/** The name of the session cookie Better Auth sets (without the `__Secure-` prefix used on HTTPS). */
export function isSessionCookie(name: string): boolean {
  return name.endsWith("better-auth.session_token");
}
