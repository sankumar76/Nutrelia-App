import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import { measurePasswordStrength } from "../src/lib/password-strength";
import { MESSAGES } from "../tests/acceptance/nut-17/oracle";
import { watchPage } from "../tests/acceptance/nut-14/browser";
import { waitForAppReady, waitForRequestQuiet } from "./support/app-ready";
import {
  GUEST_STATE,
  STRONG_PASSWORD,
  ADULT_DATE_OF_BIRTH,
  fillRegisterForm,
  formAlert,
  openRegister,
  registerThroughForm,
  uniqueCredentials,
} from "./support/auth";

// NUT-17 QA, the register page in a real browser on the production build (three engines on the
// all-browser run): AC-1 double submit, AC-2 timing and focus, AC-4 meter exposure, AC-10 labels,
// attributes, structure, layout and axe. The developer's own spec (nut-17-register.spec.ts) is left
// as it is; these cases are QA's independent ones (test design section 17).

test.use({ storageState: GUEST_STATE });

const t = messages.Auth.register;
const username = (page: Page) => page.getByLabel("User ID");
const email = (page: Page) => page.getByLabel("Email");
const password = (page: Page) => page.getByLabel("Password", { exact: true });
const submitButton = (page: Page) => page.getByRole("button", { name: t.submit });
const meter = (page: Page) => page.getByRole("meter", { name: t.strength.label });
const DIARY_URL = /\/diary\/\d{4}-\d{2}-\d{2}$/;

/** Counts server-action POSTs that leave the browser. */
function countActions(page: Page): () => number {
  let seen = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.headers()["next-action"] !== undefined) seen += 1;
  });
  return () => seen;
}

test.describe("AC1-10 one click is one account", () => {
  test("a double click, then Enter twice, on a slow server sends one request and makes one account", async ({
    page,
  }) => {
    await openRegister(page);
    const actions = countActions(page);
    await page.route("**/register", async (route) => {
      if (route.request().headers()["next-action"] !== undefined) {
        await new Promise((done) => setTimeout(done, 2_000));
      }
      await route.continue();
    });
    await fillRegisterForm(page, uniqueCredentials("dbl"));
    await submitButton(page).dblclick();
    await password(page)
      .press("Enter")
      .catch(() => undefined);
    await expect(page).toHaveURL(DIARY_URL, { timeout: 30_000 });
    expect(actions()).toBe(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/\d{4}$/);
  });
});

test.describe("AC2-03 AC2-05 AC2-06 when messages show and where focus goes", () => {
  test("no message while typing, one on the first blur, cleared as soon as the value is valid", async ({
    page,
  }) => {
    await openRegister(page);
    await expect(page.getByText(MESSAGES.passwordRules)).toHaveCount(1); // the hint only
    await password(page).pressSequentially("abc");
    await expect(page.locator('[id$="-error"], [data-slot="field-error"]')).toHaveCount(0);
    await expect(password(page)).not.toHaveAttribute("aria-invalid", "true");
    await password(page).blur();
    await expect(page.getByText(MESSAGES.passwordRules)).toHaveCount(2); // hint + error
    await expect(password(page)).toHaveAttribute("aria-invalid", "true");
    await password(page).pressSequentially("defg12345");
    // Observation (not an AC): the form validates on blur only, so the message stays while the
    // value is already valid and goes at the next blur. UX 4.4 says "on blur and on submit".
    await password(page).blur();
    await expect(page.getByText(MESSAGES.passwordRules)).toHaveCount(1);
    await expect(password(page)).not.toHaveAttribute("aria-invalid", "true");
  });

  test("an empty submit shows every message, in field order, and focuses the first invalid field", async ({
    page,
  }) => {
    await openRegister(page);
    await submitButton(page).click();
    const alert = formAlert(page);
    await expect(alert).toBeVisible();
    const lines = (await alert.locator("li").allTextContents()).map((line) => line.trim());
    expect(lines).toEqual([
      `User ID: ${MESSAGES.usernameInvalid}`,
      `Email: ${MESSAGES.emailInvalid}`,
      `Date of birth: ${t.errors.dateOfBirthInvalid}`,
      `Password: ${MESSAGES.passwordRules}`,
    ]);
    await expect(username(page)).toBeFocused();
  });

  for (const [name, fields, focus] of [
    ["only the password is invalid", { password: "abc" }, "password"],
    ["only the email is invalid", { email: "nope" }, "email"],
    ["only the User ID is invalid", { username: "x" }, "username"],
  ] as const) {
    test(`${name}: focus goes to that field`, async ({ page }) => {
      await openRegister(page);
      const good = uniqueCredentials("foc");
      await fillRegisterForm(page, { ...good, ...fields });
      // Enter in the last field submits without a pointer-down, so no blur moves the layout first
      // (the pointer path is the separate case in nut-17-qa-pointer-shift.spec.ts).
      await password(page).press("Enter");
      const target = { password, email, username }[focus](page);
      await expect(target).toBeFocused();
      await expect(target).toHaveAttribute("aria-invalid", "true");
    });
  }

  test("show/hide changes no message and the typed value stays as typed (AC2-07)", async ({
    page,
  }) => {
    await openRegister(page);
    await password(page).fill("abc");
    await password(page).blur();
    // Wait for the blur validation to settle BEFORE taking the baseline (DEF-043). A one-shot
    // `count()` right after `blur()` raced the message in WebKit (about 1 run in 5): it read 1
    // (the hint only) and the error arrived before the second read. Settled state: the hint plus
    // the one error.
    await expect(password(page)).toHaveAttribute("aria-invalid", "true");
    const rules = page.getByText(MESSAGES.passwordRules);
    await expect(rules).toHaveCount(2);
    const before = await rules.count();
    expect(before).toBe(2);
    await page.getByRole("button", { name: t.fields.password.show }).click();
    // The toggle has taken effect (the field now shows its text); only then is "no message changed"
    // a statement about the toggled state. Retrying, so it never reads a half-rendered page.
    await expect(password(page)).toHaveAttribute("type", "text");
    await expect(rules).toHaveCount(before);
    await expect(password(page)).toHaveValue("abc");
  });
});

test.describe("AC4-02 AC4-03 AC4-05 AC4-06 the strength meter", () => {
  test("after every key the visible text, the meter value and the function agree (AC4-02)", async ({
    page,
  }) => {
    await openRegister(page);
    let typed = "";
    for (const key of "Zk7q-Wm3xVb9nTc5p") {
      typed += key;
      await password(page).pressSequentially(key);
      const expected = measurePasswordStrength(typed);
      await expect(meter(page)).toHaveAttribute("aria-valuenow", String(expected.score));
      await expect(
        page.getByText(`Strength: ${t.strength[expected.level as "weak"]}`, { exact: true }),
      ).toBeVisible();
    }
    // Delete back to empty: the empty state, not a stale label.
    await password(page).fill("");
    await expect(meter(page)).toHaveAttribute("aria-valuenow", "0");
    await expect(page.getByText(/^Strength: (Weak|Fair|Good|Strong)$/)).toHaveCount(0);
  });

  test("paste and select-all-and-type update the meter too", async ({ page }) => {
    await openRegister(page);
    await password(page).fill("Horse-battery-staple-9");
    await expect(meter(page)).toHaveAttribute("aria-valuenow", "4");
    await password(page).press("ControlOrMeta+a");
    await password(page).pressSequentially("a1");
    await expect(meter(page)).toHaveAttribute("aria-valuenow", "1");
  });

  test("the meter is exposed with a name, a minimum, a maximum, an integer value and a value text (AC4-03)", async ({
    page,
  }) => {
    await openRegister(page);
    await password(page).fill("Zk7q-Wm3xVb9");
    const node = meter(page);
    await expect(node).toHaveAttribute("role", "meter");
    const [min, max, now, text] = await Promise.all(
      ["aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-valuetext"].map((name) =>
        node.getAttribute(name),
      ),
    );
    expect(Number.isInteger(Number(now))).toBe(true);
    expect(Number(min)).toBe(0);
    expect(Number(max)).toBeGreaterThan(0);
    expect(Number(now)).toBeGreaterThanOrEqual(Number(min));
    expect(Number(now)).toBeLessThanOrEqual(Number(max));
    expect(text).toMatch(/^Strength: (Weak|Fair|Good|Strong)$/);
    await expect(page.getByText(text ?? "?", { exact: true }).first()).toBeVisible();
  });

  test("announcement hygiene: nothing is assertive, and typing 20 keys adds no alert (AC4-05)", async ({
    page,
  }) => {
    await openRegister(page);
    // Scoped to the page's own content: Next's route announcer (a shadow-DOM live region) is the
    // framework's, outside `main`.
    await expect(page.locator('main [aria-live="assertive"]')).toHaveCount(0);
    await password(page).pressSequentially("Zk7q-Wm3xVb9nTc5pLd2");
    await expect(page.locator('main [aria-live="assertive"]')).toHaveCount(0);
    await expect(formAlert(page)).toHaveCount(0);
  });

  test("the password goes nowhere while it is typed: no request, no console line, no storage (AC4-06)", async ({
    page,
  }) => {
    await openRegister(page);
    await waitForRequestQuiet(page);
    const secret = "Qz8!NeverTyped-Elsewhere-31";
    const requests: string[] = [];
    const console_: string[] = [];
    page.on("request", (request) =>
      requests.push(`${request.method()} ${request.url()} ${request.postData() ?? ""}`),
    );
    page.on("console", (message) => console_.push(message.text()));
    await password(page).pressSequentially(secret);
    await page.waitForTimeout(300);
    expect(requests.filter((line) => line.includes(secret) || line.includes("POST"))).toEqual([]);
    expect(console_.join("\n")).not.toContain(secret);
    const stored = await page.evaluate(() =>
      JSON.stringify([
        Object.entries(localStorage),
        Object.entries(sessionStorage),
        document.cookie,
      ]),
    );
    expect(stored).not.toContain(secret);
    const attributes = await page.evaluate(
      (value) =>
        [...document.querySelectorAll("*")].flatMap((node) =>
          [...node.attributes]
            .filter((a) => a.value.includes(value))
            // A controlled input mirrors its own typed value in its `value` attribute: that is the
            // field itself, not a leak.
            .filter(() => !(node instanceof HTMLInputElement && node.type === "password"))
            .map((a) => `${node.tagName}.${a.name}`),
        ),
      secret,
    );
    expect(attributes).toEqual([]);
  });

  test("the empty and the filled meter take the same room, so nothing shifts while typing (AC4-07)", async ({
    page,
  }) => {
    await openRegister(page);
    const empty = await meter(page).boundingBox();
    const submitBefore = await submitButton(page).boundingBox();
    await password(page).fill("Horse-battery-staple-9");
    const filled = await meter(page).boundingBox();
    const submitAfter = await submitButton(page).boundingBox();
    expect(filled?.height).toBe(empty?.height);
    expect(filled?.width).toBe(empty?.width);
    expect(submitAfter?.y).toBe(submitBefore?.y);
  });
});

test.describe("AC10 labels, attributes and the show/hide button", () => {
  test("AC10-01 each label is above its input, is a real label, and clicking it focuses the field", async ({
    page,
  }) => {
    for (const [label, pick] of [
      ["User ID", username],
      ["Email", email],
      ["Password", password],
    ] as const) {
      // A fresh page per label: leaving a field with a message would move the layout under the
      // pointer (nut-17-qa-pointer-shift.spec.ts), which is a different case.
      await openRegister(page);
      const input = pick(page);
      await expect(page.getByLabel(label, { exact: true })).toHaveCount(1);
      const target = page.locator(`label:text-is("${label}")`);
      const labelBox = await target.boundingBox();
      const inputBox = await input.boundingBox();
      expect((labelBox?.y ?? 0) + (labelBox?.height ?? 0)).toBeLessThanOrEqual(
        (inputBox?.y ?? 0) + 1,
      );
      await target.click();
      await expect(input).toBeFocused();
    }
    await expect(page.locator("input[placeholder]")).toHaveCount(0);
  });

  test("AC10-02 attributes for password managers and phones", async ({ page }, info) => {
    await openRegister(page);
    await expect(username(page)).toHaveAttribute("autocomplete", "username");
    await expect(email(page)).toHaveAttribute("autocomplete", "email");
    await expect(email(page)).toHaveAttribute("type", "email");
    await expect(password(page)).toHaveAttribute("autocomplete", "new-password");
    await expect(password(page)).toHaveAttribute("type", "password");
    for (const input of [username(page), email(page), password(page)]) {
      await expect(input).toHaveAttribute("name", /.+/);
      await expect(input).toHaveAttribute("id", /.+/);
      await expect(input).not.toHaveAttribute("autocomplete", "off");
      await expect(input).not.toHaveAttribute("maxlength", /^(\d|\d\d|1[01]\d|12[0-7])$/);
    }
    // Recommended, not required (Sev-4 if missing): recorded as an annotation.
    for (const [name, input] of [
      ["username", username(page)],
      ["email", email(page)],
    ] as const) {
      for (const attribute of ["autocapitalize", "autocorrect", "spellcheck"]) {
        if ((await input.getAttribute(attribute)) === null) {
          info.annotations.push({
            type: "observation",
            description: `${name} has no ${attribute}`,
          });
        }
      }
    }
  });

  test("AC10-03 the show/hide button: a plain button right after the field, constant name, aria-pressed, Enter and Space, never submits, focus stays", async ({
    page,
  }) => {
    await openRegister(page);
    const actions = countActions(page);
    const toggle = page.getByRole("button", { name: t.fields.password.show });
    await expect(toggle).toHaveAttribute("type", "button");
    await password(page).fill(STRONG_PASSWORD);
    await password(page).press("Tab");
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await toggle.press("Enter");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(password(page)).toHaveAttribute("type", "text");
    await toggle.press("Space");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(password(page)).toHaveAttribute("type", "password");
    await expect(toggle).toBeFocused();
    await expect(password(page)).toHaveValue(STRONG_PASSWORD);
    // The accessible name never flips while aria-pressed does.
    await expect(page.getByRole("button", { name: /Hide password/i })).toHaveCount(0);
    expect(actions()).toBe(0);
    const box = await toggle.boundingBox();
    expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(24);
  });

  test("AC10-04 the password hint is linked before any error; an error is linked and aria-invalid only while invalid", async ({
    page,
  }) => {
    await openRegister(page);
    const describedBefore = (await password(page).getAttribute("aria-describedby")) ?? "";
    expect(describedBefore).not.toBe("");
    const hint = await page.locator(`[id="${describedBefore.split(" ")[0] ?? ""}"]`).textContent();
    expect(hint).toContain(MESSAGES.passwordRules);
    await expect(password(page)).not.toHaveAttribute("aria-invalid", "true");
    await password(page).fill("abc");
    await password(page).blur();
    await expect(password(page)).toHaveAttribute("aria-invalid", "true");
    const ids = ((await password(page).getAttribute("aria-describedby")) ?? "").split(" ");
    const texts = await Promise.all(ids.map((id) => page.locator(`[id="${id}"]`).textContent()));
    expect(texts.join(" ")).toContain(MESSAGES.passwordRules);
    expect(ids.length).toBeGreaterThan(describedBefore.split(" ").length - 1);
  });

  test("AC10-05 AC10-06 one alert region, the spinner is decorative, and the button works again after an error", async ({
    page,
  }) => {
    await openRegister(page);
    await fillRegisterForm(page, { ...uniqueCredentials("alert"), password: "Password1" });
    await page.route("**/register", async (route) => {
      if (route.request().headers()["next-action"] !== undefined)
        await new Promise((done) => setTimeout(done, 800));
      await route.continue();
    });
    await submitButton(page).click();
    const busy = page.getByRole("button", { name: t.submitting });
    await expect(busy).toBeDisabled();
    await expect(busy.locator("svg")).toHaveAttribute("aria-hidden", "true");
    await expect(page.getByText(MESSAGES.passwordCommon).last()).toBeVisible();
    await expect(submitButton(page)).toBeEnabled();
    await expect(page.locator('main [role="alert"]')).toHaveCount(1);
    await expect(password(page)).toBeFocused();
  });

  test("AC10-13 paste is allowed: no handler stops it, no maxlength, no repeat-password field", async ({
    page,
  }) => {
    await openRegister(page);
    const prevented = await password(page).evaluate((input) => {
      const data = new DataTransfer();
      data.setData("text/plain", "Pasted-Passw0rd");
      const event = new ClipboardEvent("paste", {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      });
      input.dispatchEvent(event);
      const drop = new Event("drop", { bubbles: true, cancelable: true });
      input.dispatchEvent(drop);
      return event.defaultPrevented || drop.defaultPrevented;
    });
    expect(prevented).toBe(false);
    await expect(
      page.locator('input[type="password"], input[name*="confirm" i], input[name*="repeat" i]'),
    ).toHaveCount(1);
    await expect(page.locator("input[readonly]")).toHaveCount(0);
  });
});

test.describe("AC10-12 AC10-08 structure and layout", () => {
  test("title, one H1, one main, language, the skip link is the first Tab stop, no side menu or bottom bar", async ({
    page,
    browserName,
  }) => {
    await openRegister(page);
    await expect(page).toHaveTitle("Create account | Nutrelia");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.locator('[data-slot="sidebar"], [data-slot="bottom-bar"], nav')).toHaveCount(
      0,
    );
    // WebKit does not Tab to links unless a system setting is on (same note as the NUT-15 spec).
    if (browserName !== "webkit") {
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name: /skip to/i })).toBeFocused();
    }
    const viewport = await page.locator('meta[name="viewport"]').getAttribute("content");
    expect(viewport ?? "").not.toMatch(/maximum-scale|user-scalable\s*=\s*(no|0)/i);
  });

  for (const width of [320, 360, 767, 768, 1023, 1024, 1440, 1920]) {
    test(`at ${String(width)} px: column at most 400 px, fields ${width < 768 ? "44" : "40"} px high, no sideways scroll`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await openRegister(page);
      const form = page.locator("form");
      const box = await form.boundingBox();
      expect(box?.width ?? 0).toBeLessThanOrEqual(400.5);
      if (width >= 768) {
        const left = box?.x ?? 0;
        const right = width - left - (box?.width ?? 0);
        expect(Math.abs(left - right)).toBeLessThanOrEqual(1.5);
      } else {
        expect(box?.x ?? 0).toBeGreaterThanOrEqual(15.5);
      }
      for (const input of [username(page), email(page), password(page)]) {
        const height = (await input.boundingBox())?.height ?? 0;
        expect(Math.round(height)).toBe(width < 768 ? 44 : 40);
      }
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test("AC10-14 every visible string on the page comes from en.json", async ({ page }) => {
    await openRegister(page);
    const values: string[] = [];
    const walk = (node: unknown): void => {
      if (typeof node === "string") values.push(node);
      else if (typeof node === "object" && node !== null) Object.values(node).forEach(walk);
    };
    walk(messages);
    const patterns = values.map(
      (value) =>
        new RegExp(
          `^${value.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{[a-zA-Z]+\}/g, ".+")}$`,
        ),
    );
    const shown = await page.evaluate(() => {
      const found = new Set<string>();
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        const parent = node.parentElement;
        const text = (node.textContent ?? "").trim();
        if (text === "" || parent === null || parent.closest("script,style,noscript")) continue;
        const style = getComputedStyle(parent);
        if (style.display === "none" || style.visibility === "hidden") continue;
        found.add(text);
      }
      for (const element of document.querySelectorAll("[aria-label],[title]")) {
        for (const name of ["aria-label", "title"]) {
          const value = element.getAttribute(name);
          if (value !== null && value.trim() !== "") found.add(value.trim());
        }
      }
      return [...found];
    });
    const unmatched = shown.filter((text) => !patterns.some((pattern) => pattern.test(text)));
    expect(unmatched).toEqual([]);
  });
});

test.describe("AC10-11 axe in every state, light and dark, at a phone and a desktop width", () => {
  for (const scheme of ["light", "dark"] as const) {
    for (const width of [360, 1440]) {
      test(`${scheme} ${String(width)} px: default, errors, visible password and each meter level have no serious or critical violation`, async ({
        page,
      }) => {
        // Nine scans and four meter levels in one test: three times the default time on a loaded machine.
        test.slow();
        await page.emulateMedia({ colorScheme: scheme });
        await page.setViewportSize({ width, height: 900 });
        await openRegister(page);
        const scan = async (state: string): Promise<void> => {
          const result = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze();
          const bad = result.violations.filter(
            (v) => v.impact === "serious" || v.impact === "critical",
          );
          expect(
            bad.map(
              (v) => `${state}: ${v.id} ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
            ),
          ).toEqual([]);
        };
        await scan("default");
        for (const sample of ["a", "kQ7zkQ7zkQ7z", "Zk7q-Wm3xVb9", "Horse-battery-staple-9"]) {
          await password(page).fill(sample);
          await scan(`meter ${String(sample.length)}`);
        }
        await page.getByRole("button", { name: t.fields.password.show }).click();
        await scan("visible password");
        await password(page).fill("");
        await password(page).press("Enter");
        await expect(formAlert(page)).toBeVisible();
        await scan("all errors");
      });
    }
  }
});

test.describe("SEC-09 SEC-04 hostile input and a planted cookie", () => {
  test("script, HTML and SQL text in every field is refused, never run and never reflected as markup", async ({
    page,
  }) => {
    let dialog = false;
    page.on("dialog", (d) => {
      dialog = true;
      void d.dismiss();
    });
    await openRegister(page);
    const hostile = `<img src=x onerror=alert(1)>`;
    await fillRegisterForm(page, {
      username: hostile,
      email: `"><script>alert(2)</script>@example.test`,
      dateOfBirth: ADULT_DATE_OF_BIRTH(),
      password: `'; DROP TABLE app_user; --`,
    });
    await password(page).press("Enter");
    await expect(formAlert(page)).toBeVisible();
    expect(dialog).toBe(false);
    expect(await page.locator("img[src='x'], form script").count()).toBe(0);
    const html = await page.content();
    expect(html).not.toContain("<img src=x");
    await expect(page).toHaveURL(/\/register$/);
  });

  test("a cookie planted before registration is replaced by a fresh signed token", async ({
    page,
    context,
    baseURL,
  }) => {
    const planted = "attacker-chosen-token.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA%3D";
    await context.addCookies([
      {
        name: "better-auth.session_token",
        value: planted,
        url: baseURL ?? "http://localhost:3100",
      },
    ]);
    await registerThroughForm(page, uniqueCredentials("fix"));
    const cookies = (await context.cookies()).filter(
      (cookie) => cookie.name === "better-auth.session_token",
    );
    expect(cookies).toHaveLength(1);
    expect(cookies[0]?.value).not.toBe(planted);
    expect(cookies[0]?.value).not.toContain("attacker-chosen-token");
  });

  test("server-side field error then success: the second try in the same page lands on the Diary", async ({
    page,
  }) => {
    await openRegister(page);
    const good = uniqueCredentials("retry");
    await fillRegisterForm(page, { ...good, password: "Password1" });
    await submitButton(page).click();
    await expect(page.getByText(MESSAGES.passwordCommon).last()).toBeVisible();
    await password(page).fill(good.password);
    await submitButton(page).click();
    await expect(page).toHaveURL(DIARY_URL);
    await waitForAppReady(page);
  });
});

test.describe("G-01 no CSP violation, console error or warning on /register in any state (three engines)", () => {
  test("load, blur errors, server refusal, visible password and success", async ({ page }) => {
    const watch = await watchPage(page);
    await openRegister(page);
    await password(page).fill("abc");
    await password(page).blur();
    await username(page).fill("a");
    await username(page).blur();
    await page.getByRole("button", { name: t.fields.password.show }).click();
    await fillRegisterForm(page, { ...uniqueCredentials("csp"), password: "Password1" });
    await password(page).press("Enter");
    await expect(page.getByText(MESSAGES.passwordCommon).last()).toBeVisible();
    await password(page).fill(STRONG_PASSWORD);
    await password(page).press("Enter");
    await expect(page).toHaveURL(DIARY_URL);
    await waitForAppReady(page);
    await waitForRequestQuiet(page);
    expect(await watch.violations()).toEqual([]);
    expect(
      watch.logged.filter((line) => !/Failed to load resource.*(404|40\d)/.test(line)),
    ).toEqual([]);
  });
});
