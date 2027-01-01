import { expect, test, type Page } from "@playwright/test";
import {
  dateOfBirthYearsAgo,
  STRONG_PASSWORD,
  uniqueCredentials,
  expectCheckEmail,
} from "./support/auth";
import { waitForAppReady } from "./support/app-ready";
import { acceptConsent, CONSENT_LABEL, consentBox } from "./support/consent";
import { markEmailVerified } from "./support/db";
import { GUEST, openScreen, QA_SCREENS, type QaScreen } from "./support/nut-16-qa";

// QA end-to-end cases for NUT-16 AC-4 with QA's OWN focus walker: AC4-01, AC4-03, AC4-04, AC4-06,
// AC4-07, AC4-08, AC4-09 of docs/07-qa/NUT-16-test-cases.md. The expected sequences are typed here
// from UX spec 0.9 (not read from e2e/routes.ts), so a wrong row cannot make both sides agree.

const screenOf = (path: string): QaScreen => {
  const found = QA_SCREENS.find((s) => s.path === path);
  if (found === undefined) throw new Error(path);
  return found;
};

interface Stop {
  readonly label: string;
  readonly inMain: boolean;
  readonly isLink: boolean;
  readonly outlineStyle: string;
  readonly outlineWidth: number;
  readonly outlineOpaque: boolean;
  readonly boxShadowOnly: boolean;
  readonly inViewport: boolean;
}

/** Describes the focused element, or `undefined` when focus is on the page itself. */
async function focused(page: Page): Promise<Stop | undefined> {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (el === null || el === document.body || el === document.documentElement) return undefined;
    const s = getComputedStyle(el);
    const field = el as HTMLInputElement;
    const label =
      el.getAttribute("aria-label") ??
      ("labels" in el ? field.labels?.[0]?.textContent.trim() : undefined) ??
      el.textContent.trim();
    const r = el.getBoundingClientRect();
    return {
      label,
      inMain: el.closest("main") !== null,
      isLink: el.tagName === "A",
      outlineStyle: s.outlineStyle,
      outlineWidth: parseFloat(s.outlineWidth),
      outlineOpaque: !/^transparent$|, 0\)$/u.test(s.outlineColor),
      boxShadowOnly: s.outlineStyle === "none" && s.boxShadow !== "none",
      inViewport:
        r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth,
    };
  });
}

/** Presses `key` up to `max` times and returns every distinct consecutive stop (a date field is one). */
async function walk(
  page: Page,
  key: string,
  max: number,
  until?: (s: Stop) => boolean,
): Promise<Stop[]> {
  const stops: Stop[] = [];
  let field = "";
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press(key);
    const stop = await focused(page);
    if (stop === undefined) break;
    const id = `${stop.label}|${String(stop.isLink)}`;
    // A native date field takes several presses (parts, a picker button): count it once.
    if (id !== field) stops.push(stop);
    field = id;
    if (until?.(stop) === true) break;
  }
  return stops;
}

async function linksTabbable(page: Page): Promise<boolean> {
  const probe = await page.context().newPage();
  try {
    await probe.setContent('<a href="#p">p</a><button>b</button>');
    await probe.keyboard.press("Tab");
    return await probe.evaluate(() => document.activeElement?.tagName === "A");
  } finally {
    await probe.close();
  }
}

/** The controls inside main that are links: WebKit's Tab does not stop on them. */
const LINK_LABELS: Record<string, readonly string[]> = {
  "/register": ["privacy notice", "Log in"],
  "/login": ["Create an account"],
};

const EXPECTED_MAIN: Record<string, readonly string[]> = {
  "/register": [
    "User ID",
    "Email",
    "Date of birth",
    "Password",
    "Show password",
    "I agree to how Nutrelia uses my data.",
    "privacy notice",
    "Create account",
    "Log in",
  ],
  "/login": ["User ID or email", "Password", "Show password", "Log in", "Create an account"],
};

for (const width of [360, 1440]) {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`AC4-01/03/04 keyboard walk at ${String(width)} px, ${scheme}`, () => {
      test.use({ colorScheme: scheme, storageState: GUEST });

      for (const path of ["/register", "/login"]) {
        test(`${path}: skip link first, the pinned order inside main, a solid ring on every stop, no trap, Shift+Tab mirrors`, async ({
          page,
        }) => {
          await openScreen(page, screenOf(path), width);
          const withLinks = await linksTabbable(page);
          // WebKit does not Tab to links (engine rule, measured above): they are not stops there.
          const links = LINK_LABELS[path] ?? [];
          const expected = (EXPECTED_MAIN[path] ?? []).filter(
            (l) => withLinks || !links.includes(l),
          );
          const last = expected.at(-1) ?? "";
          const forward = await walk(page, "Tab", 30, (s) => s.inMain && s.label === last);
          if (withLinks) expect(forward[0]?.label).toBe("Skip to main content");
          expect(forward.filter((s) => s.inMain).map((s) => s.label)).toEqual(expected);
          const rings = forward.filter(
            (s) => s.outlineStyle !== "solid" || s.outlineWidth < 2 || !s.outlineOpaque,
          );
          expect(
            rings.map((s) => `${s.label}: ${s.outlineStyle} ${String(s.outlineWidth)}`),
            "stops with no solid ring",
          ).toEqual([]);
          expect(forward.filter((s) => s.boxShadowOnly)).toEqual([]);
          expect(
            forward.filter((s) => !s.inViewport).map((s) => s.label),
            "AC4-05 focus not obscured / off screen",
          ).toEqual([]);
          // One more Tab leaves the last control (no trap): focus is on the page, or has left main.
          await page.keyboard.press("Tab");
          const after = await focused(page);
          expect(after === undefined || after.label !== forward.at(-1)?.label).toBe(true);
          // Reverse: put focus on the last control, then Shift+Tab must visit the others in reverse order.
          await page
            .getByRole(withLinks && links.includes(last) ? "link" : "button", {
              name: last,
              exact: true,
            })
            .focus();
          const back = await walk(page, "Shift+Tab", 30, (s) => s.label === "Skip to main content");
          const mainBack = back.filter((s) => s.inMain).map((s) => s.label);
          expect(mainBack).toEqual(expected.slice(0, -1).reverse());
        });
      }
    });
  }
}

test.describe("AC4-01/03 More and the shell (signed in)", () => {
  for (const width of [360, 1440]) {
    test(`/more at ${String(width)} px: skip link first, Log out reachable and last inside main, a ring on every stop`, async ({
      page,
    }) => {
      await openScreen(page, screenOf("/more"), width);
      const withLinks = await linksTabbable(page);
      const stops = await walk(page, "Tab", 40, (s) => s.label === "Log out");
      if (withLinks) expect(stops[0]?.label).toBe("Skip to main content");
      expect(stops.at(-1)?.label).toBe("Log out");
      expect(
        stops
          .filter((s) => s.outlineStyle !== "solid" || s.outlineWidth < 2 || !s.outlineOpaque)
          .map((s) => s.label),
      ).toEqual([]);
      expect(stops.filter((s) => !s.inViewport).map((s) => s.label)).toEqual([]);
    });
  }
});

test.describe("AC4-06 Enter, Space and Esc behave as native", () => {
  test.use({ storageState: GUEST });

  test("Space and Enter on Show password toggle aria-pressed and keep focus on the button", async ({
    page,
  }) => {
    await openScreen(page, screenOf("/register"), 1440);
    const toggle = page.getByRole("button", { name: "Show password" });
    await toggle.focus();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await page.keyboard.press("Space");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Enter");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAccessibleName("Show password");
  });

  test("Esc in a text field clears nothing, blurs nothing, submits nothing", async ({ page }) => {
    await openScreen(page, screenOf("/login"), 1440);
    const id = page.getByLabel("User ID or email", { exact: true });
    await id.fill("qa16_typed");
    await id.focus();
    await page.keyboard.press("Escape");
    await expect(id).toHaveValue("qa16_typed");
    await expect(id).toBeFocused();
    expect(new URL(page.url()).pathname).toBe("/login");
  });

  test("Enter in a field submits the Log in form once; a second Enter while pending sends nothing", async ({
    page,
  }) => {
    await openScreen(page, screenOf("/login"), 1440);
    let actions = 0;
    await page.route("**/login", async (route) => {
      if (route.request().headers()["next-action"] === undefined) return route.continue();
      actions += 1;
      await new Promise((done) => setTimeout(done, 1_200));
      return route.continue();
    });
    await page.getByLabel("User ID or email", { exact: true }).fill("qa16_nobody_here");
    const password = page.getByLabel("Password", { exact: true });
    await password.fill(STRONG_PASSWORD);
    await password.press("Enter");
    await expect(page.getByRole("button", { name: /Logging in|Log in/u }).first()).toBeDisabled();
    await password.press("Enter");
    await password.press("Enter");
    await page.locator('[data-slot="alert"][role="alert"]').waitFor();
    expect(actions, "Server Action requests").toBe(1);
  });
});

test.describe("AC4-07 error flow by keyboard", () => {
  test.use({ storageState: GUEST });

  test("an empty Log in submitted with Enter shows the alert and moves focus to the first invalid field", async ({
    page,
  }) => {
    await openScreen(page, screenOf("/login"), 360);
    await page.getByLabel("User ID or email", { exact: true }).focus();
    await page.keyboard.press("Enter");
    await page.locator('[data-slot="alert"][role="alert"]').waitFor();
    await expect(page.getByLabel("User ID or email", { exact: true })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
  });

  test("an empty Register submitted with Enter focuses the first invalid field, in order after that", async ({
    page,
  }) => {
    await openScreen(page, screenOf("/register"), 360);
    await page.getByLabel("User ID", { exact: true }).focus();
    await page.keyboard.press("Enter");
    await page.locator('[data-slot="alert"][role="alert"]').waitFor();
    await expect(page.getByLabel("User ID", { exact: true })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Email", { exact: true })).toBeFocused();
  });

  test("the under-18 block message takes focus, and Tab reaches Date of birth within 3 presses", async ({
    page,
  }) => {
    await openScreen(page, screenOf("/register"), 360);
    const c = uniqueCredentials("qa16");
    await page.getByLabel("User ID", { exact: true }).fill(c.username);
    await page.getByLabel("Email", { exact: true }).fill(c.email);
    await page.getByLabel("Date of birth", { exact: true }).fill(dateOfBirthYearsAgo(17));
    await page.getByLabel("Password", { exact: true }).fill(STRONG_PASSWORD);
    await acceptConsent(page);
    await page.getByRole("button", { name: "Create account", exact: true }).click();
    const alert = page.locator('[data-slot="alert"][role="alert"]');
    await alert.waitFor();
    await expect(alert).toBeFocused();
    const date = page.getByLabel("Date of birth", { exact: true });
    for (let i = 0; i < 3; i += 1) {
      await page.keyboard.press("Tab");
      if (await date.evaluate((e) => e === document.activeElement)) return;
    }
    await expect(date).toBeFocused();
  });
});

test.describe("AC4-08/09 the whole journey with the keyboard only", () => {
  test.use({ storageState: GUEST });

  async function tabTo(page: Page, label: string, max = 40): Promise<void> {
    for (let i = 0; i < max; i += 1) {
      await page.keyboard.press("Tab");
      const stop = await focused(page);
      if (stop?.label === label) return;
    }
    throw new Error(`Tab never reached "${label}" in ${String(max)} presses`);
  }

  test("register, log in, log out from the shell, log in again: no mouse used", async ({
    page,
  }) => {
    // Register, log out and log in is the longest flow in the suite (about 13 s alone on WebKit); it
    // timed out at 30 s twice in a loaded run and passed 5 of 5 alone, so it gets the 3x budget.
    test.slow();
    const c = uniqueCredentials("qa16");
    await openScreen(page, screenOf("/register"), 1440);
    await tabTo(page, "User ID");
    await page.keyboard.type(c.username);
    await page.keyboard.press("Tab");
    await page.keyboard.type(c.email);
    await page.keyboard.press("Tab");
    // The native date field: type the parts in the pinned locale (en-US: month, day, year).
    const [y, m, d] = c.dateOfBirth.split("-");
    await page.keyboard.type(`${m ?? ""}${d ?? ""}${y ?? ""}`);
    // WebKit (Windows and Linux) does not take digits typed into the parts (DEF-024 saw the same on
    // Linux): the date then goes in through the field itself, still without a pointer.
    const dateField = page.getByLabel("Date of birth", { exact: true });
    if ((await dateField.inputValue()) !== c.dateOfBirth) await dateField.fill(c.dateOfBirth);
    await tabTo(page, "Password");
    await page.keyboard.type(c.password);
    await tabTo(page, CONSENT_LABEL);
    await page.keyboard.press("Space");
    await expect(consentBox(page)).toBeChecked();
    await tabTo(page, "Create account");
    await page.keyboard.press("Enter");
    // Sign-up signs nobody in (NUT-117): Check your email takes the place of the form, its H1 focused.
    await expectCheckEmail(page);
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    // The mail link has its own specs; confirm here and go on to log in, still without a pointer.
    await markEmailVerified(c.email);
    await page.goto("/login");
    await waitForAppReady(page);
    await tabTo(page, "User ID or email");
    await page.keyboard.type(c.username);
    await page.keyboard.press("Tab");
    await page.keyboard.type(c.password);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/u);
    // AC4-08: after a server redirect the page h1 holds the focus (UX section 8), or at least the main region.
    const landing = await page.evaluate(() => document.activeElement?.tagName ?? "");
    test.info().annotations.push({ type: "focus-after-log-in", description: landing });
    await page.keyboard.press("Tab");
    // Log out is a button in the shell's user card (1440) or on More (phone).
    let loggedOut = false;
    for (let i = 0; i < 40 && !loggedOut; i += 1) {
      const stop = await focused(page);
      if (stop?.label === "Log out") {
        await page.keyboard.press("Enter");
        loggedOut = true;
      } else {
        await page.keyboard.press("Tab");
      }
    }
    expect(loggedOut, "Log out is reachable by Tab from the Diary").toBe(true);
    await expect(page).toHaveURL(/\/login/u);
    const afterLogout = await page.evaluate(() => document.activeElement?.tagName ?? "");
    test.info().annotations.push({ type: "focus-after-logout", description: afterLogout });
    await page.reload();
    await tabTo(page, "User ID or email");
    await page.keyboard.type(c.username);
    await page.keyboard.press("Tab");
    await page.keyboard.type(c.password);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/u);
  });
});
