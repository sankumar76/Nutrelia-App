import { expect, test, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import {
  GUEST_STATE,
  fillRegisterForm,
  formAlert,
  openRegister,
  uniqueCredentials,
} from "./support/auth";

// NUT-17 QA round 2: independent checks of two review findings the developer fixed in 399f9e6.
//   QLT-01  a successful registration never shows the error alert, not even for a frame, on its way
//           to the Diary.
//   QLT-02  after a server failure (a 500, or a request that never arrives) the form says so and
//           focus is on the enabled submit button, so a keyboard user can try again at once.
// The developer's own checks are in nut-17-register.spec.ts; these are written separately, watch the
// DOM from the first byte (a MutationObserver sees a flash a screenshot or a poll would miss) and
// add a second failure in a row and a retry that then succeeds.

test.use({ storageState: GUEST_STATE });

const t = messages.Auth.register;
// The button's accessible name changes while the request runs ("Creating account..."), so a locator
// that waits for the busy state has to match both names.
const escapeForRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const submitButton = (page: Page) =>
  page.getByRole("button", {
    name: new RegExp(`^(${escapeForRegExp(t.submit)}|${escapeForRegExp(t.submitting)})$`),
  });
const password = (page: Page) => page.getByLabel("Password", { exact: true });
const INTERNAL = t.errors.internal;
const SEEN_KEY = "qa17.alertsSeen";

test.describe("QLT-01 no error alert at any moment of a successful registration", () => {
  test("a MutationObserver sees no alert element from first paint to the Diary", async ({
    page,
  }) => {
    // Survives a full navigation: the log lives in sessionStorage, not in the page.
    await page.addInitScript((key) => {
      const log = (what: string): void => {
        const previous = window.sessionStorage.getItem(key) ?? "";
        window.sessionStorage.setItem(key, `${previous}${what}|`);
      };
      const looksLikeAlert = (node: Node): boolean =>
        node instanceof Element &&
        (node.matches('[data-slot="alert"], [role="alert"]') ||
          node.querySelector('[data-slot="alert"], [role="alert"]') !== null);
      new MutationObserver((records) => {
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (looksLikeAlert(node)) log(`added:${(node as Element).outerHTML.slice(0, 80)}`);
          }
          if (record.type === "attributes" && looksLikeAlert(record.target)) {
            log(`attr:${record.attributeName ?? ""}`);
          }
        }
      }).observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["role", "data-slot"],
      });
    }, SEEN_KEY);

    await openRegister(page);
    await fillRegisterForm(page, uniqueCredentials("q1"));
    await password(page).press("Enter");
    await expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/);
    await page.waitForLoadState("load");
    const seen = await page.evaluate((key) => window.sessionStorage.getItem(key), SEEN_KEY);
    expect(seen ?? "", "alert-like nodes seen during the registration").toBe("");
    await expect(formAlert(page)).toHaveCount(0);
  });

  test("a click on Create account (held like a person) gives the same: no alert, then the Diary", async ({
    page,
  }) => {
    await openRegister(page);
    const credentials = uniqueCredentials("q1b");
    await fillRegisterForm(page, credentials);
    await page.evaluate(() => {
      new MutationObserver((records) => {
        for (const record of records) {
          for (const node of record.addedNodes) {
            const isAlert =
              node instanceof Element &&
              (node.matches('[data-slot="alert"]') ||
                node.querySelector('[data-slot="alert"]') !== null);
            if (isAlert) document.documentElement.dataset["qa17Flash"] = "alert";
          }
        }
      }).observe(document.body, { subtree: true, childList: true });
    });
    await submitButton(page).click({ delay: 120 });
    await expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/);
    expect(await page.evaluate(() => document.documentElement.dataset["qa17Flash"] ?? "")).toBe("");
  });
});

/** Answers every Create account request (a POST to /register) with `answer`, and counts them. */
async function failServer(page: Page, answer: "500" | "abort"): Promise<{ posts: () => number }> {
  let posts = 0;
  await page.route("**/register", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }
    posts += 1;
    if (answer === "abort") await route.abort("connectionreset");
    else await route.fulfill({ status: 500, contentType: "text/plain", body: "boom" });
  });
  return { posts: () => posts };
}

for (const answer of ["500", "abort"] as const) {
  test.describe(`QLT-02 a server failure (${answer})`, () => {
    test("shows the form-level message, leaves the button enabled and puts focus on it", async ({
      page,
    }) => {
      await openRegister(page);
      await fillRegisterForm(page, uniqueCredentials("q2"));
      const server = await failServer(page, answer);
      await password(page).press("Enter");

      await expect(formAlert(page)).toContainText(INTERNAL);
      await expect(submitButton(page)).toBeEnabled();
      await expect(submitButton(page)).toBeFocused();
      await expect(submitButton(page)).not.toHaveAttribute("aria-busy", "true");
      // It is the server's fault, not the person's: no field is flagged and the answers are kept.
      await expect(page.locator('input[aria-invalid="true"]')).toHaveCount(0);
      await expect(page.getByLabel("User ID")).not.toHaveValue("");
      expect(server.posts()).toBe(1);
    });

    test("a second failure in a row puts focus back on the button, and a retry then succeeds", async ({
      page,
    }) => {
      await openRegister(page);
      await fillRegisterForm(page, uniqueCredentials("q2b"));
      const server = await failServer(page, answer);
      await password(page).press("Enter");
      await expect(submitButton(page)).toBeFocused();

      // Focus is on the button: Enter there is the whole keyboard retry.
      await page.keyboard.press("Enter");
      await expect.poll(() => server.posts()).toBe(2);
      await expect(formAlert(page)).toContainText(INTERNAL);
      await expect(submitButton(page)).toBeEnabled();
      await expect(submitButton(page)).toBeFocused();

      // The server comes back: the same form, untouched, now registers.
      await page.unroute("**/register");
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/);
    });
  });
}

test.describe("QLT-11 pressing Create account again after a conflict", () => {
  test("does not pull focus back to the conflict message while the request runs", async ({
    page,
    browser,
  }) => {
    // A real conflict (AC-6): someone else already registered this email.
    const first = uniqueCredentials("q11");
    const other = await browser.newContext({ storageState: GUEST_STATE });
    try {
      const otherPage = await other.newPage();
      await openRegister(otherPage);
      await fillRegisterForm(otherPage, first);
      await password(otherPage).press("Enter");
      await expect(otherPage).toHaveURL(/\/diary\//);
    } finally {
      await other.close();
    }

    await openRegister(page);
    await fillRegisterForm(page, { ...uniqueCredentials("q11b"), email: first.email });
    await password(page).press("Enter");
    await expect(formAlert(page)).toContainText(t.errors.conflict);
    await expect(formAlert(page)).toBeFocused();

    // Hold the second request open so the "while it runs" window can be observed.
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/register", async (route) => {
      if (route.request().method() === "POST") await gate;
      await route.continue();
    });
    await page.keyboard.press("Tab"); // focus leaves the alert; the button is the next stop or the form
    await submitButton(page).focus();
    await page.keyboard.press("Enter");
    await expect(submitButton(page)).toBeDisabled();
    const onAlert = await page.evaluate(
      () => document.activeElement?.matches('[data-slot="alert"]') ?? false,
    );
    expect(onAlert, "focus must not go back to the conflict alert while the request runs").toBe(
      false,
    );
    release();
    await expect(formAlert(page)).toContainText(t.errors.conflict);
    await expect(formAlert(page)).toBeFocused();
  });
});
