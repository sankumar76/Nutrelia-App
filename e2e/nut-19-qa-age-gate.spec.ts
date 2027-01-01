import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type Response } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { addDays, yearsBefore } from "../tests/acceptance/nut-19/age-oracle";
import { settleAfterLoad } from "./support/app-ready";
import {
  GUEST_STATE,
  fillRegisterForm,
  formAlert,
  openRegister,
  registerThroughForm,
  uniqueCredentials,
  withoutSession,
} from "./support/auth";

// QA end-to-end cases for NUT-19 (docs/07-qa/NUT-19-test-cases.md): AC1-03, AC1-10, AC2-01,
// AC2-03, AC2-06, AC3-07, AC3-08, AC4-02 to AC4-04, AC5-04, AC5-05, AC7-03, AC7-06, AC8-01 to
// AC8-07, X-04, and QLT-03 (the date typed through the field's own segments). Dates are computed
// from the IST date the server uses (AS-SM-03), never fixed years, and are synthetic.

const t = messages.Auth.register;
const BLOCK = t.errors.underAge;
const INVALID = t.errors.dateOfBirthInvalid;
const DIARY_URL = /\/diary\/\d{4}-\d{2}-\d{2}$/;

test.use({ storageState: GUEST_STATE });

// Every case here registers an account or loads the register form several times. On WebKit with two
// workers some of them hit the default 30 s on page-load waits with no failed assertion (DEF-023
// scope, C61, NUT-96); the cases that do varies run to run, so the whole file gets test.slow().
test.beforeEach(() => {
  test.slow();
});

function istToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
const eighteenToday = () => yearsBefore(istToday(), 18);
const dateField = (page: Page) => page.getByLabel("Date of birth");
const submit = (page: Page) => page.getByRole("button", { name: t.submit }).click();

/** A boundary case computed twice around the action, so an IST midnight in between repeats it. */
async function sameIstDay<T>(work: () => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const before = istToday();
    const result = await work();
    if (istToday() === before) return result;
  }
  return work();
}

test.describe("AC1-10, AC7-06 a signed-up adult: the date of birth is in no cookie, URL or title", () => {
  test("after sign-up the cookies, URL, title and page HTML hold no date of birth", async ({
    page,
    context,
  }) => {
    const credentials = { ...uniqueCredentials("qa19a"), dateOfBirth: "1987-06-05" };
    await registerThroughForm(page, credentials);
    const cookies = await context.cookies();
    for (const cookie of cookies) {
      expect(decodeURIComponent(cookie.value)).not.toContain("1987-06-05");
      expect(decodeURIComponent(cookie.value)).not.toContain("06/05/1987");
    }
    expect(page.url()).not.toMatch(/1987/u);
    expect(await page.title()).not.toMatch(/1987/u);
    expect(await page.content()).not.toContain("1987-06-05");
    expect(await page.evaluate(() => document.referrer)).not.toContain("1987");
  });
});

test.describe("AC2-01, AC2-03, AC7-03 the block through the real form", () => {
  test("shows the verbatim message, sets no cookie on any response, stores nothing, and no response echoes the date", async ({
    page,
  }) => {
    const dob = addDays(eighteenToday(), 1); // 17 years 364 days
    const credentials = { ...uniqueCredentials("qa19b"), dateOfBirth: dob };
    const responses: Response[] = [];
    page.on("response", (response) => responses.push(response));
    await openRegister(page);
    const beforeCount = responses.length;
    await fillRegisterForm(page, credentials);
    await sameIstDay(async () => {
      await submit(page);
      await expect(formAlert(page)).toHaveText(BLOCK);
    });
    expect(BLOCK).toBe(
      "Nutrelia is for people aged 18 and over, so we cannot create this account. We have not saved any of your details.",
    );
    // No response of the attempt sets a cookie, and none contains the date, in any common format.
    const attempt = responses.slice(beforeCount);
    expect(attempt.length).toBeGreaterThan(0);
    const [y, m, d] = dob.split("-");
    for (const response of attempt) {
      const headers = await response.allHeaders();
      expect(headers["set-cookie"], response.url()).toBeUndefined();
      if (response.request().method() === "POST") {
        const body = await response.text().catch(() => "");
        for (const shape of [
          dob,
          `${d ?? ""}/${m ?? ""}/${y ?? ""}`,
          `${m ?? ""}/${d ?? ""}/${y ?? ""}`,
        ]) {
          expect(body, `${response.url()} ${shape}`).not.toContain(shape);
        }
        expect(body).not.toContain(credentials.email);
        expect(body).not.toContain(credentials.password);
      }
    }
    // Nothing stored in the browser; the URL is unchanged and clean.
    expect(withoutSession(await page.context().cookies())).toEqual([]);
    expect(
      await page.evaluate(async () => {
        const dbs = await indexedDB.databases();
        return [localStorage.length, sessionStorage.length, dbs.length, document.cookie];
      }),
    ).toEqual([0, 0, 0, ""]);
    expect(page.url()).toMatch(/\/register$/u);
    expect(await page.title()).not.toContain(y ?? "unset");
    // The sentence is in one alert only.
    await expect(formAlert(page)).toHaveCount(1);
  });

  test("the block is the same sentence for a taken email and User ID (AC-6, no enumeration)", async ({
    page,
    browser,
    baseURL,
  }) => {
    const first = uniqueCredentials("qa19c");
    const other = await browser.newContext({ baseURL: baseURL ?? "", storageState: GUEST_STATE });
    const otherPage = await other.newPage();
    await registerThroughForm(otherPage, first);
    await other.close();
    await openRegister(page);
    await fillRegisterForm(page, { ...first, dateOfBirth: addDays(eighteenToday(), 1) });
    await submit(page);
    await expect(formAlert(page)).toHaveText(BLOCK);
    await expect(page.getByText(t.errors.usernameTaken)).toHaveCount(0);
    await expect(page.getByText(t.errors.conflict)).toHaveCount(0);
  });
});

test.describe("AC2-06, AC3-07, AC3-08 the browser clock and zone never decide", () => {
  for (const timezoneId of ["Pacific/Kiritimati", "Pacific/Pago_Pago", "Asia/Kolkata"]) {
    test(`in ${timezoneId}: 18 years ago today (IST) and the day before are accepted, the day after is blocked`, async ({
      browser,
      baseURL,
    }) => {
      const context = await browser.newContext({
        baseURL: baseURL ?? "",
        storageState: GUEST_STATE,
        timezoneId,
      });
      try {
        const page = await context.newPage();
        const edge = eighteenToday();
        // Blocked first (a failed attempt must not stop the next from working).
        await openRegister(page);
        await fillRegisterForm(page, {
          ...uniqueCredentials("qa19z"),
          dateOfBirth: addDays(edge, 1),
        });
        await submit(page);
        await expect(formAlert(page)).toHaveText(BLOCK);
        // The date field carries no min or max from the browser clock.
        await expect(dateField(page)).not.toHaveAttribute("min", /.+/u);
        await expect(dateField(page)).not.toHaveAttribute("max", /.+/u);
        // Accepted: the 18th birthday itself, in this zone.
        await dateField(page).fill(eighteenToday());
        await submit(page);
        await expect(page).toHaveURL(DIARY_URL);
      } finally {
        await context.close();
      }
    });
  }

  test("AC3-08 a 29 February birth date passes the form, the action and the database column", async ({
    page,
  }) => {
    await registerThroughForm(page, {
      ...uniqueCredentials("qa19leap"),
      dateOfBirth: "2000-02-29",
    });
    await expect(page).toHaveURL(DIARY_URL);
  });
});

test.describe("AC4-02, AC4-03, AC4-04 invalid dates", () => {
  for (const [name, value] of [
    ["empty", ""],
    ["tomorrow in India", addDays(istToday(), 1)],
    ["31 Dec 1899", "1899-12-31"],
  ] as const) {
    test(`${name}: "Enter a valid date of birth." beside the field, linked, nothing stored, cleared when corrected`, async ({
      page,
    }) => {
      const credentials = { ...uniqueCredentials("qa19i"), dateOfBirth: value };
      await openRegister(page);
      await fillRegisterForm(page, credentials);
      await submit(page);
      await expect(formAlert(page)).toContainText(INVALID);
      await expect(formAlert(page)).not.toContainText(BLOCK);
      await expect(dateField(page)).toHaveAttribute("aria-invalid", "true");
      await expect(page).toHaveURL(/\/register$/u);
      await dateField(page).fill(eighteenToday());
      await submit(page);
      await expect(page).toHaveURL(DIARY_URL);
    });
  }

  test("AC4-03 a valid date that is only young (yesterday) is the block, not 'Enter a valid date'", async ({
    page,
  }) => {
    await openRegister(page);
    await fillRegisterForm(page, {
      ...uniqueCredentials("qa19y"),
      dateOfBirth: addDays(istToday(), -1),
    });
    await submit(page);
    await expect(formAlert(page)).toHaveText(BLOCK);
    await expect(page.getByText(INVALID)).toHaveCount(0);
  });
});

test.describe("AC5-04, AC5-05 crafted requests", () => {
  test("replaying the form's own Server Action request with an under-18 date gets the block, no cookie, and creates no account", async ({
    page,
    request,
    baseURL,
  }) => {
    const minor = { ...uniqueCredentials("qa19r"), dateOfBirth: addDays(eighteenToday(), 1) };
    let captured: { headers: Record<string, string>; body: string } | undefined;
    page.on("request", (req) => {
      if (req.method() === "POST" && req.headers()["next-action"] !== undefined) {
        captured = { headers: req.headers(), body: req.postData() ?? "" };
      }
    });
    await openRegister(page);
    await fillRegisterForm(page, minor);
    await submit(page);
    await expect(formAlert(page)).toHaveText(BLOCK);
    expect(captured, "the form sent one Server Action request").toBeDefined();
    if (captured === undefined) return;
    const headers = Object.fromEntries(
      Object.entries(captured.headers).filter(([k]) =>
        ["next-action", "content-type", "accept", "next-router-state-tree"].includes(k),
      ),
    );
    const replay = await request.post("/register", {
      headers: { ...headers, origin: new URL(baseURL ?? "http://localhost").origin },
      data: captured.body,
    });
    const body = await replay.text();
    expect(body).toContain(BLOCK);
    expect(replay.headers()["set-cookie"]).toBeUndefined();
    expect(body).not.toContain(minor.dateOfBirth);
    // The same body with a foreign Origin is refused (NUT-17 AC-9) and creates nothing.
    const foreign = await request.post("/register", {
      headers: { ...headers, origin: "https://evil.example.test" },
      data: captured.body.replace(minor.dateOfBirth, "1990-01-01"),
    });
    expect(foreign.headers()["set-cookie"]).toBeUndefined();
    expect(await foreign.text()).not.toContain("1990-01-01");
    // Nothing exists for those credentials: the log-in form refuses them.
    await page.goto("/login");
    await page.getByLabel("User ID or email").fill(minor.username);
    await page.getByLabel("Password", { exact: true }).fill(minor.password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/login/u);
  });

  test("AC5-05 Better Auth's own endpoints answer 404 with an adult body, an under-18 extra field and no date at all", async ({
    request,
    baseURL,
  }) => {
    const origin = new URL(baseURL ?? "http://localhost").origin;
    const c = uniqueCredentials("qa19door");
    for (const extra of [
      {},
      { dateOfBirth: addDays(eighteenToday(), 1) },
      { dateOfBirth: "1990-01-01" },
    ]) {
      const response = await request.post("/api/auth/sign-up/email", {
        data: {
          name: c.username,
          username: c.username,
          email: c.email,
          password: c.password,
          ...extra,
        },
        headers: { Origin: origin },
      });
      expect(response.status()).toBe(404);
      expect(response.headers()["set-cookie"]).toBeUndefined();
    }
    for (const path of ["/api/auth/get-session", "/api/auth/sign-up", "/api/auth/ok"]) {
      expect((await request.get(path)).status(), path).toBe(404);
    }
  });
});

test.describe("AC8-01 to AC8-06 the block state, for keyboard and screen-reader users", () => {
  test("the alert is the only role=alert of the form, takes focus on every blocked submit, the date field points at it, the text is real text", async ({
    page,
  }) => {
    await openRegister(page);
    await fillRegisterForm(page, {
      ...uniqueCredentials("qa19d"),
      dateOfBirth: addDays(eighteenToday(), 1),
    });
    for (let i = 0; i < 2; i += 1) {
      await page.getByLabel("Email").focus();
      await submit(page);
      await expect(formAlert(page)).toHaveText(BLOCK);
      await expect(formAlert(page)).toHaveCount(1);
      await expect(formAlert(page)).toBeFocused();
    }
    const id = await formAlert(page).getAttribute("id");
    await expect(dateField(page)).toHaveAttribute("aria-invalid", "true");
    expect(await dateField(page).getAttribute("aria-describedby")).toContain(id ?? "unset");
    await expect(formAlert(page).locator("svg")).toHaveAttribute("aria-hidden", "true");
  });

  test("keeps User ID, email and the date for editing, and Shift+Tab leaves the alert without a trap", async ({
    page,
    browserName,
  }) => {
    const c = { ...uniqueCredentials("qa19k"), dateOfBirth: addDays(eighteenToday(), 1) };
    await openRegister(page);
    await fillRegisterForm(page, c);
    await submit(page);
    await expect(formAlert(page)).toBeFocused();
    await expect(page.getByLabel("User ID")).toHaveValue(c.username);
    await expect(page.getByLabel("Email")).toHaveValue(c.email);
    await expect(dateField(page)).toHaveValue(c.dateOfBirth);
    if (browserName !== "webkit") {
      await page.keyboard.press("Shift+Tab");
      await expect(formAlert(page)).not.toBeFocused();
    }
  });

  test("AC8-06 the date field has a visible label, a linked hint, a native date type, autocomplete=bday, no min or max, and a usable height", async ({
    page,
  }) => {
    await openRegister(page);
    const field = dateField(page);
    await expect(field).toHaveAttribute("type", "date");
    await expect(field).toHaveAttribute("autocomplete", "bday");
    // Same convention as the other fields of the form (noValidate; no native required, NUT-17): recorded, not asserted.
    expect(await field.getAttribute("required")).toBe(
      await page.getByLabel("Email").getAttribute("required"),
    );
    await expect(field).not.toHaveAttribute("min", /.+/u);
    await expect(field).not.toHaveAttribute("max", /.+/u);
    await expect(page.getByText(t.fields.dateOfBirth.hint)).toBeVisible();
    const describedBy = (await field.getAttribute("aria-describedby")) ?? "";
    const hintId = await page.getByText(t.fields.dateOfBirth.hint).getAttribute("id");
    expect(describedBy).toContain(hintId ?? "unset");
    const box = await field.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(40);
  });
});

type DateRoute = "segments" | "separated-segments" | "text";

/** Puts the route that worked in the test report, so a CI run shows what each engine did. */
function recordRoute(route: DateRoute): void {
  test.info().annotations.push({ type: "date-route", description: route });
}

/**
 * Types a date the way a person does, with the keyboard; `fill()` is not used to enter it. Engines take
 * the keys differently, so the routes are tried in turn and each is checked against the value the page
 * reports. The test then asserts the same exact value as before, so a route that does not produce the
 * intended date can never pass:
 *  - "segments": the digits straight through month, day and year (en-US order; Chromium, Firefox);
 *  - "separated-segments": the same with "/" between the parts, which is how a person types a US date
 *    and the only way WebKit on Linux moves from one segment to the next (measured on the Playwright
 *    Linux image: without the separators that engine leaves the value empty);
 *  - "text": the ISO text typed into a control that takes plain text (Playwright WebKit on Windows).
 * The engine is never chosen by name. A failure lists every route and the value it left, so a CI log
 * shows what the engine did.
 */
async function typeDate(page: Page, iso: string): Promise<DateRoute> {
  const field = dateField(page);
  const [y = "", m = "", d = ""] = iso.split("-");
  const routes: { name: DateRoute; select: boolean; keys: string }[] = [
    { name: "segments", select: false, keys: `${m}${d}${y}` },
    { name: "separated-segments", select: false, keys: `${m}/${d}/${y}` },
    { name: "text", select: true, keys: iso },
  ];
  const seen: string[] = [];
  for (const route of routes) {
    // Reset only the control between routes (what is typed never goes through fill()).
    await field.evaluate((el: HTMLInputElement) => {
      el.value = "";
    });
    await field.click();
    if (route.select) await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type(route.keys);
    const matched = await expect
      .poll(() => field.inputValue(), { timeout: 750 })
      .toBe(iso)
      .then(
        () => true,
        () => false,
      );
    if (matched) return route.name;
    seen.push(`${route.name}: "${await field.inputValue()}"`);
  }
  throw new Error(`typing ${iso} left no matching value (${seen.join("; ")})`);
}

test.describe("QLT-03 the date typed with the keyboard, not set with fill()", () => {
  test("typing a full year gives the same YYYY-MM-DD value and the account is created", async ({
    page,
  }) => {
    const dob = "1987-06-05";
    await openRegister(page);
    const credentials = { ...uniqueCredentials("qa19t"), dateOfBirth: "" };
    await fillRegisterForm(page, credentials);
    recordRoute(await typeDate(page, dob));
    await expect(dateField(page)).toHaveValue(dob);
    await submit(page);
    await expect(page).toHaveURL(DIARY_URL);
  });

  test("a typed date of a minor is blocked the same way as a filled one", async ({ page }) => {
    const target = addDays(eighteenToday(), 1);
    await openRegister(page);
    await fillRegisterForm(page, { ...uniqueCredentials("qa19t"), dateOfBirth: "" });
    recordRoute(await typeDate(page, target));
    await expect(dateField(page)).toHaveValue(target);
    await submit(page);
    await expect(formAlert(page)).toHaveText(BLOCK);
  });
});

test.describe("AC8-07, X-04 axe, widths and CSP in the three Register states", () => {
  function states(page: Page): Record<string, () => Promise<void>> {
    return {
      default: async () => openRegister(page),
      invalid: async () => {
        await openRegister(page);
        await fillRegisterForm(page, { ...uniqueCredentials("qa19x"), dateOfBirth: "" });
        await submit(page);
        await expect(formAlert(page)).toContainText(INVALID);
      },
      block: async () => {
        await openRegister(page);
        await fillRegisterForm(page, {
          ...uniqueCredentials("qa19x"),
          dateOfBirth: addDays(eighteenToday(), 1),
        });
        await submit(page);
        await expect(formAlert(page)).toHaveText(BLOCK);
      },
    };
  }

  for (const scheme of ["light", "dark"] as const) {
    for (const width of [320, 360, 1440]) {
      test(`${scheme} at ${String(width)} px: axe finds no serious or critical issue, no sideways scroll, no console error or CSP violation`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme: scheme });
        await page.setViewportSize({ width, height: 900 });
        const problems: string[] = [];
        page.on("console", (message) => {
          if (message.type() === "error") problems.push(message.text());
        });
        page.on("pageerror", (error) => problems.push(error.message));
        const all = states(page);
        for (const [name, enter] of Object.entries(all)) {
          await enter();
          await settleAfterLoad(page);
          const results = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
            .analyze();
          const bad = results.violations.filter(
            (v) => v.impact === "serious" || v.impact === "critical",
          );
          expect(
            bad.map((v) => `${name}: ${v.id} ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
            `${scheme} ${String(width)} ${name}`,
          ).toEqual([]);
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          );
          expect(overflow, `${name} sideways scroll`).toBeLessThanOrEqual(0);
        }
        expect(problems.filter((p) => !/Failed to load resource/u.test(p))).toEqual([]);
      });
    }
  }
});
