import { expect, test, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { LINE } from "../tests/acceptance/nut-107/oracle";
import { waitForAppReady } from "./support/app-ready";
import {
  GUEST_STATE,
  STRONG_PASSWORD,
  dateOfBirthYearsAgo,
  fillLoginForm,
  fillRegisterForm,
  formAlert,
  uniqueCredentials,
} from "./support/auth";
import { control, FORMS, PHONE, SITE, type Expectation } from "./support/field-text";
import { registerElsewhere } from "./support/nut-18";
import { measureOverflow, overflowProblem } from "./support/overflow";

// NUT-107 + NUT-115 combined (condition C84, NUT-115 AC-5 line half and AC-10 half B), with NUT-97
// merged: the Register and Log in pages with both stories in place. NUT-115 asserts sizes only,
// NUT-107 asserts aria-required and the line only; this one file asserts both, on purpose
// (docs/07-qa/NUT-115-test-cases.md section 5, CMB-01 to CMB-06). All engines.

test.use({ storageState: GUEST_STATE });
test.setTimeout(90_000);

const WIDTHS: ReadonlyArray<readonly [number, Expectation]> = [
  [360, PHONE],
  [767, PHONE],
  [768, SITE],
  [1280, SITE],
];
const LABEL_PX = "14px";
const LINE_PX = "14px";

const lineOf = (page: Page) => page.getByText(LINE, { exact: true });

async function sizeOf(locator: ReturnType<Page["locator"]>): Promise<string> {
  return locator.evaluate((el) => getComputedStyle(el).fontSize);
}

for (const form of FORMS) {
  for (const [width, expected] of WIDTHS) {
    test(`CMB-01/02 ${form.path} at ${String(width)} px: fields ${expected.size} and aria-required, the line ${LINE_PX} and once above the first field`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(form.path);
      await waitForAppReady(page);
      await page.evaluate(() => document.fonts.ready);
      for (const label of form.labels) {
        const field = control(page, label);
        await expect(field, label).toHaveAttribute("aria-required", "true");
        expect(await sizeOf(field), `${label} font size`).toBe(expected.size);
      }
      // The line and the labels are not field text: 14 px at every width, even below 768 px.
      await expect(lineOf(page)).toHaveCount(1);
      expect(await sizeOf(lineOf(page)), "the line is not field text").toBe(LINE_PX);
      expect(await sizeOf(page.locator("label").first()), "label").toBe(LABEL_PX);
      const above = await lineOf(page).evaluate((line) => {
        const first = line.closest("form")?.querySelector("input");
        return (
          first !== null &&
          first !== undefined &&
          (line.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
        );
      });
      expect(above).toBe(true);
      // The show/hide button is still free of aria-required with the larger fields.
      await expect(
        page.getByRole("button", { name: form.password.show, exact: true }),
      ).not.toHaveAttribute("aria-required", /.*/);
    });
  }

  test(`CMB-05 ${form.path} at 360 px with the summary, the line and 16 px fields: no sideways scroll, nothing clipped, Submit reachable`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto(form.path);
    await waitForAppReady(page);
    const submit = page.getByRole("button", { name: form.submit, exact: true });
    await submit.click();
    await expect(formAlert(page)).toBeVisible();
    expect(overflowProblem(await measureOverflow(page))).toBeUndefined();
    await submit.scrollIntoViewIfNeeded();
    await expect(submit).toBeInViewport();
    for (const label of form.labels) {
      const clipped = await control(page, label).evaluate(
        (el) => el.scrollHeight > el.clientHeight,
      );
      expect(clipped, label).toBe(false);
    }
    await expect(lineOf(page)).toHaveCount(1);
  });

  test(`CMB-06 ${form.path} on a phone in landscape (844 x 390, touch): fields 16 px, the line 14 px, aria-required intact, summary then line then fields`, async ({
    browser,
    baseURL,
    browserName,
  }) => {
    const context = await browser.newContext({
      ...(baseURL === undefined ? {} : { baseURL }),
      storageState: GUEST_STATE,
      viewport: { width: 844, height: 390 },
      hasTouch: true,
      isMobile: browserName !== "firefox",
    });
    try {
      const page = await context.newPage();
      await page.goto(form.path);
      await waitForAppReady(page);
      const coarse = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
      test.skip(!coarse, "engine-limit: this engine reports a fine pointer for the touch context");
      for (const label of form.labels) {
        const field = control(page, label);
        await expect(field).toHaveAttribute("aria-required", "true");
        expect(await sizeOf(field), label).toBe("16px");
      }
      expect(await sizeOf(lineOf(page)), "the line").toBe(LINE_PX);
      await page.getByRole("button", { name: form.submit, exact: true }).tap();
      await expect(formAlert(page)).toBeVisible();
      const order = await page
        .locator("form[novalidate]")
        .evaluate((element) =>
          [...element.children]
            .slice(0, 3)
            .map((child) =>
              child.getAttribute("role") === "alert"
                ? "summary"
                : child.tagName === "P"
                  ? "line"
                  : "field",
            ),
        );
      expect(order).toEqual(["summary", "line", "field"]);
      expect(overflowProblem(await measureOverflow(page))).toBeUndefined();
      await expect(lineOf(page)).toHaveCount(1);
    } finally {
      await context.close();
    }
  });
}

test("CMB-03 locked log-in (NUT-97): Alert, line, first field; one alert; the disabled password keeps aria-required and 16 px at 360", async ({
  page,
  browser,
  baseURL,
}) => {
  const login = messages.Auth.login;
  const user = { ...uniqueCredentials("Qa107Lock"), password: STRONG_PASSWORD };
  await registerElsewhere(browser, baseURL, user);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/login");
  await waitForAppReady(page);
  const submit = page.getByRole("button", { name: login.submit, exact: true });
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    await fillLoginForm(page, user.username, "Wr0ng-password 1");
    await submit.click();
    await expect(formAlert(page)).toHaveText(login.errors.invalidCredentials);
  }
  await fillLoginForm(page, user.username, "Wr0ng-password 1");
  await submit.click();
  await expect(formAlert(page)).toHaveText(login.errors.rateLimited);
  const password = page.getByLabel("Password", { exact: true });
  await expect(password).toBeDisabled();
  await expect(password).toHaveAttribute("aria-required", "true");
  expect(await sizeOf(password)).toBe("16px");
  await expect(formAlert(page)).toHaveCount(1);
  await expect(lineOf(page)).toHaveCount(1);
  const inside = await lineOf(page).evaluate((line) => line.closest('[role="alert"]') !== null);
  expect(inside).toBe(false);
  const order = await page
    .locator("form[novalidate]")
    .evaluate((element) =>
      [...element.children]
        .slice(0, 3)
        .map((child) =>
          child.getAttribute("role") === "alert"
            ? "alert"
            : child.tagName === "P"
              ? "line"
              : "field",
        ),
    );
  expect(order).toEqual(["alert", "line", "field"]);
  await expect(
    page.getByRole("button", { name: login.fields.password.show, exact: true }),
  ).not.toHaveAttribute("aria-required", /.*/);
});

test("CMB-04 under-18 on Register: the 18+ Alert comes first, the line second, one line, fields keep aria-required", async ({
  page,
}) => {
  const t = messages.Auth.register;
  const user = { ...uniqueCredentials("Qa107Age"), dateOfBirth: dateOfBirthYearsAgo(10) };
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/register");
  await waitForAppReady(page);
  await fillRegisterForm(page, user);
  await page.getByRole("button", { name: t.submit, exact: true }).click();
  await expect(formAlert(page)).toHaveText(t.errors.underAge);
  const order = await page
    .locator("form[novalidate]")
    .evaluate((element) =>
      [...element.children]
        .slice(0, 3)
        .map((child) =>
          child.getAttribute("role") === "alert"
            ? "alert"
            : child.tagName === "P"
              ? "line"
              : "field",
        ),
    );
  expect(order).toEqual(["alert", "line", "field"]);
  await expect(lineOf(page)).toHaveCount(1);
  await expect(page.locator("input[aria-required='true']")).toHaveCount(4);
});
