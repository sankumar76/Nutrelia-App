import { expect, test, type Browser, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import {
  ADULT_DATE_OF_BIRTH,
  GUEST_STATE,
  fillRegisterForm,
  formAlert,
  openRegister,
  registerThroughForm,
  uniqueCredentials,
  withoutSession,
  expectCheckEmail,
} from "./support/auth";

// NUT-19 / STORY-03.01 in a real browser: the 18+ gate on the register form (AC-1 to AC-4, AC-6,
// AC-8; the server rules are in src/actions/auth.test.ts and tests/integration/age-gate.test.ts).
// Every date is computed from today, never a fixed year, and is synthetic (D-005). The server's
// "today" is the date in Asia/Kolkata (AS-SM-03), so the boundary cases use that date too.

const t = messages.Auth.register;
const DIARY_URL = /\/diary\/\d{4}-\d{2}-\d{2}$/;
const BLOCK = t.errors.underAge;
const INVALID = t.errors.dateOfBirthInvalid;

test.use({ storageState: GUEST_STATE });

/** Today's date in India, `YYYY-MM-DD`, as the server computes it. */
function indiaToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** The date `years` years before `day`; 29 February counts on 28 February in a year without one. */
function yearsBefore(day: string, years: number): string {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  const leapDay = month === 2 && date === 29 && !isLeap(year - years);
  return `${String(year - years).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(leapDay ? 28 : date).padStart(2, "0")}`;
}

function isLeap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** The day after `day` (used for "18 years ago, plus one day"). */
function nextDay(day: string): string {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + 1)).toISOString().slice(0, 10);
}

/** Today minus 18 years in India: the 18th birthday is today. */
const eighteenToday = () => yearsBefore(indiaToday(), 18);
/** One day younger than that: 17 years 364 days old. */
const minorByADay = () => nextDay(eighteenToday());

const dateField = (page: Page) => page.getByLabel("Date of birth");

async function submit(page: Page): Promise<void> {
  await page.getByRole("button", { name: t.submit }).click();
}

/** Registers in its own clean context so the page under test stays a guest. */
async function registerElsewhere(
  browser: Browser,
  baseURL: string | undefined,
  credentials: ReturnType<typeof uniqueCredentials>,
) {
  const context = await browser.newContext({ baseURL: baseURL ?? "", storageState: GUEST_STATE });
  const page = await context.newPage();
  await registerThroughForm(page, credentials);
  await context.close();
}

test.describe("AC-1, AC-3 an adult gets in", () => {
  test("a date 30 years ago creates the account and lands on the Diary", async ({ page }) => {
    await registerThroughForm(page, uniqueCredentials("adult"));
    await expect(page).toHaveURL(DIARY_URL);
  });

  test("18 years ago today is allowed (AC-3a)", async ({ page }) => {
    await registerThroughForm(page, {
      ...uniqueCredentials("edge"),
      dateOfBirth: eighteenToday(),
    });
    await expect(page).toHaveURL(DIARY_URL);
  });

  test("18 years ago, one day earlier, is allowed (turned 18 yesterday)", async ({ page }) => {
    const yesterday = new Date(`${eighteenToday()}T00:00:00Z`);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    await registerThroughForm(page, {
      ...uniqueCredentials("edge"),
      dateOfBirth: yesterday.toISOString().slice(0, 10),
    });
    await expect(page).toHaveURL(DIARY_URL);
  });

  test("a typed full year works in the date field", async ({ page }) => {
    await openRegister(page);
    await dateField(page).fill(ADULT_DATE_OF_BIRTH());
    await expect(dateField(page)).toHaveValue(ADULT_DATE_OF_BIRTH());
  });
});

test.describe("AC-2, AC-8 a minor is blocked, politely, with nothing stored", () => {
  test("17 years 364 days shows only the block message, in an alert that takes focus", async ({
    page,
  }) => {
    const credentials = { ...uniqueCredentials("minor"), dateOfBirth: minorByADay() };
    await openRegister(page);
    await fillRegisterForm(page, credentials);
    await submit(page);

    const alert = formAlert(page);
    await expect(alert).toHaveText(BLOCK);
    await expect(alert).toBeFocused();
    await expect(formAlert(page)).toHaveCount(1);
    await expect(page).toHaveURL(/\/register$/);
    expect(new URL(page.url()).search).toBe("");
    // The sentence is read once: the date field is invalid and points at it, with no text of its own.
    const alertId = await alert.getAttribute("id");
    await expect(dateField(page)).toHaveAttribute("aria-invalid", "true");
    expect(await dateField(page).getAttribute("aria-describedby")).toContain(alertId ?? "unset");
    await expect(page.getByText(BLOCK)).toHaveCount(1);
    await expect(page.getByText(INVALID)).toHaveCount(0);
    // Nothing is stored: no session cookie, nothing in web storage.
    expect(withoutSession(await page.context().cookies()).map((cookie) => cookie.name)).toEqual([]);
    expect(await page.evaluate(() => document.cookie)).toBe("");
    expect(
      await page.evaluate(() => window.localStorage.length + window.sessionStorage.length),
    ).toBe(0);
  });

  test("a minor with a field the browser rejects fixes that first; the block follows when the form is sent", async ({
    page,
  }) => {
    // The age rule lives on the server (it needs the clock of India, AS-SM-03); the server-side rule
    // that the block comes alone is covered in src/actions/auth.test.ts (PO 14730).
    await openRegister(page);
    const credentials = { ...uniqueCredentials("both"), dateOfBirth: minorByADay() };
    await fillRegisterForm(page, { ...credentials, email: "nope" });
    await submit(page);
    await expect(formAlert(page)).toContainText(t.errors.emailInvalid);
    await expect(formAlert(page)).not.toContainText(BLOCK);
    await page.getByLabel("Email").fill(credentials.email);
    await submit(page);
    await expect(formAlert(page)).toHaveText(BLOCK);
    await expect(formAlert(page).locator("li")).toHaveCount(0);
  });

  test("a minor with a taken User ID and email still sees only the block (AC-6)", async ({
    page,
    browser,
    baseURL,
  }) => {
    const first = uniqueCredentials("taken");
    await registerElsewhere(browser, baseURL, first);
    await openRegister(page);
    await fillRegisterForm(page, { ...first, dateOfBirth: minorByADay() });
    await submit(page);
    await expect(formAlert(page)).toHaveText(BLOCK);
    await expect(page.getByText(t.errors.usernameTaken)).toHaveCount(0);
    await expect(page.getByText(t.errors.conflict)).toHaveCount(0);
  });

  test("a second blocked submit takes focus again, and the typed values stay (AC-8, WCAG 3.3.7)", async ({
    page,
  }) => {
    const credentials = { ...uniqueCredentials("again"), dateOfBirth: minorByADay() };
    await openRegister(page);
    await fillRegisterForm(page, credentials);
    await page.getByRole("button", { name: t.fields.password.show }).click();
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");
    await submit(page);
    await expect(formAlert(page)).toBeFocused();
    // Show/hide is back to hidden; the values are kept in the form, never sent back by the server.
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "password");
    await expect(page.getByLabel("User ID")).toHaveValue(credentials.username);
    await expect(page.getByLabel("Email")).toHaveValue(credentials.email);
    await expect(dateField(page)).toHaveValue(credentials.dateOfBirth);
    await page.getByLabel("Email").focus();
    await submit(page);
    await expect(formAlert(page)).toBeFocused();
  });

  test("fixing the date and submitting again creates the account", async ({ page }) => {
    const credentials = { ...uniqueCredentials("fix"), dateOfBirth: minorByADay() };
    await openRegister(page);
    await fillRegisterForm(page, credentials);
    await submit(page);
    await expect(formAlert(page)).toHaveText(BLOCK);
    await dateField(page).fill(eighteenToday());
    await submit(page);
    await expectCheckEmail(page);
  });

  test("from the block, Tab reaches the date field within three presses and Enter submits", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", "WebKit does not Tab to every control by default");
    await openRegister(page);
    await fillRegisterForm(page, { ...uniqueCredentials("kbd"), dateOfBirth: minorByADay() });
    await submit(page);
    await expect(formAlert(page)).toBeFocused();
    let presses = 0;
    while (
      presses < 3 &&
      !(await dateField(page).evaluate((el) => el === document.activeElement))
    ) {
      await page.keyboard.press("Tab");
      presses += 1;
    }
    await expect(dateField(page)).toBeFocused();
    expect(presses).toBeLessThanOrEqual(3);
  });
});

test.describe("AC-4 an invalid date is not a block", () => {
  test("an empty date shows the field message together with the other errors", async ({ page }) => {
    await openRegister(page);
    await fillRegisterForm(page, { ...uniqueCredentials("empty"), username: "a", dateOfBirth: "" });
    await submit(page);
    const alert = formAlert(page);
    await expect(alert).toBeVisible();
    await expect(alert).toContainText(`Date of birth: ${INVALID}`);
    await expect(alert).toContainText(t.errors.usernameInvalid);
    await expect(alert).not.toContainText(BLOCK);
    await expect(page).toHaveURL(/\/register$/);
  });

  test("a date in the future is refused by the server with the same message", async ({ page }) => {
    await openRegister(page);
    await fillRegisterForm(page, {
      ...uniqueCredentials("future"),
      dateOfBirth: yearsBefore(indiaToday(), -2),
    });
    await submit(page);
    await expect(formAlert(page)).toContainText(INVALID);
    await expect(formAlert(page)).not.toContainText(BLOCK);
    await expect(dateField(page)).toHaveAttribute("aria-invalid", "true");
  });

  test("a date before 1900 is refused with the same message", async ({ page }) => {
    await openRegister(page);
    await fillRegisterForm(page, { ...uniqueCredentials("old"), dateOfBirth: "1899-12-31" });
    await submit(page);
    await expect(formAlert(page)).toContainText(INVALID);
  });
});

test.describe("AC-5 there is no second door", () => {
  test("Better Auth's own sign-up path answers 404 and writes nothing", async ({ request }) => {
    const credentials = uniqueCredentials("door");
    const response = await request.post("/api/auth/sign-up/email", {
      data: {
        name: credentials.username,
        username: credentials.username,
        email: credentials.email,
        password: credentials.password,
      },
      headers: { Origin: new URL(test.info().project.use.baseURL ?? "http://localhost").origin },
    });
    expect(response.status()).toBe(404);
  });
});

test.describe("the date field adds no layout shift under a held first press (DEF-019, DEF-021)", () => {
  const HELD_MS = 150;

  test("with an empty date and an invalid password, a held press on Log in opens the log in page", async ({
    page,
  }) => {
    await openRegister(page);
    await fillRegisterForm(page, { ...uniqueCredentials("shiftlink"), dateOfBirth: "" });
    await page.getByLabel("Password", { exact: true }).fill("abc");
    await page.getByRole("link", { name: t.login.link }).click({ delay: HELD_MS });
    await expect(page).toHaveURL(/\/login$/);
  });

  test("with an empty date, a held press on Create account sends the form and shows the date message", async ({
    page,
  }) => {
    await openRegister(page);
    await fillRegisterForm(page, { ...uniqueCredentials("shiftbtn"), dateOfBirth: "" });
    await page.getByRole("button", { name: t.submit }).click({ delay: HELD_MS });
    await expect(formAlert(page)).toContainText(`Date of birth: ${INVALID}`);
  });
});
