import { expect, test } from "@playwright/test";
import {
  computed,
  DESKTOP,
  GALLERY,
  openTooltipByFocus,
  PHONE,
  waitForHydration,
  watchPage,
} from "../tests/acceptance/nut-14/browser";
import { waitForAppReady } from "./support/app-ready";

// NUT-14 QA, component behaviour on /dev/components (AC-3, AC-9): label association, checkbox,
// form validation and focus, tooltip, and that the gallery shows every component in every state.
// Test cases AC3-09, AC3-10, AC3-12, AC3-15, AC4-08 (observation), AC9-01..AC9-03.
// The 404 branch of the gate cannot be reached on a running server (architecture v1.0.5 section 10,
// UI rule 5: APP_ENV allows only local, ci and preview); the unit test with a mocked env covers it.

test.use({ colorScheme: "light", viewport: DESKTOP });

test.describe("AC-9: the gallery shows every component in every state", () => {
  test("AC9-01 the page answers 200, has one h1 and a main landmark, and shows the disabled-opacity hint", async ({
    page,
  }) => {
    const response = await page.goto(GALLERY);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByText("Disabled controls are shown at 50% opacity.")).toBeVisible();
    await expect(page).toHaveTitle(/\S/);
  });

  test("AC9-02 counts: 8 buttons (4 variants, each also disabled), 3 inputs, 3 checkboxes, 2 alerts, form, skeleton, toast, tooltip, tabular sample, Logo", async ({
    page,
  }) => {
    await page.goto(GALLERY);
    await expect(page.locator("[data-slot=button][data-variant=default]")).not.toHaveCount(0);
    for (const variant of ["default", "outline", "ghost", "destructive"])
      await expect(
        page.locator(`main [data-slot=button][data-variant=${variant}]:disabled`),
      ).toHaveCount(1);
    for (const variant of ["default", "outline", "ghost", "destructive"])
      await expect(
        page.locator(`main [data-slot=button][data-variant=${variant}]:enabled`).first(),
      ).toBeVisible();
    await expect(page.locator("#gallery-default, #gallery-invalid, #gallery-disabled")).toHaveCount(
      3,
    );
    await expect(page.getByRole("checkbox")).toHaveCount(3);
    await expect(page.locator("[data-slot=alert]")).toHaveCount(2);
    await expect(page.locator("main form")).toHaveCount(1);
    await expect(page.locator("[data-slot=skeleton]").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Show a toast" })).toBeVisible();
    await expect(page.getByRole("button", { name: "What is a tooltip?" })).toBeVisible();
    await expect(page.getByTestId("tabular-wide")).toBeVisible();
    await expect(page.getByText("Nutrelia", { exact: true }).first()).toBeVisible();
  });

  test("AC9-03 the page contains no hex colour in its inline attributes and loads no stylesheet other than the app's own", async ({
    page,
    baseURL,
  }) => {
    await page.goto(GALLERY);
    const inline = await page.evaluate(() =>
      [...document.querySelectorAll("[style]")].map(
        (element) => element.getAttribute("style") ?? "",
      ),
    );
    expect(inline.filter((value) => /#[0-9a-f]{3,8}\b/i.test(value))).toEqual([]);
    const sheets = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLLinkElement>("link[rel=stylesheet]")].map(
        (link) => link.href,
      ),
    );
    for (const href of sheets) expect(href.startsWith(String(baseURL))).toBe(true);
  });
});

test.describe("AC-3: Label, Input and Checkbox behaviour", () => {
  test("AC3-09 clicking a Label focuses its Input and the Input's accessible name is the label text", async ({
    page,
  }) => {
    await page.goto(GALLERY);
    await page.locator("label[for=gallery-default]").click();
    await expect(page.locator("#gallery-default")).toBeFocused();
    await expect(page.getByRole("textbox", { name: "Food name" })).toBeVisible();
    // The hint is linked, not only placed near the field.
    const describedBy =
      (await page.locator("#gallery-default").getAttribute("aria-describedby")) ?? "";
    await expect(page.locator(`[id="${describedBy}"]`)).toBeVisible();
  });

  test("AC3-08 the invalid Input is linked to its message, which is announced", async ({
    page,
  }) => {
    await page.goto(GALLERY);
    const invalid = page.locator("#gallery-invalid");
    await expect(invalid).toHaveAttribute("aria-invalid", "true");
    const target = page.locator(`[id="${(await invalid.getAttribute("aria-describedby")) ?? ""}"]`);
    await expect(target).toHaveAttribute("role", "alert");
    await expect(target).not.toHaveText("");
  });

  test("AC3-10 Space toggles the Checkbox, aria-checked and data-state follow, and a click on the label toggles it", async ({
    page,
  }) => {
    await page.goto(GALLERY);
    const box = page.locator("#gallery-unchecked");
    await box.focus();
    await expect(box).toHaveAttribute("aria-checked", "false");
    await page.keyboard.press("Space");
    await expect(box).toHaveAttribute("aria-checked", "true");
    await expect(box).toHaveAttribute("data-state", "checked");
    await page.keyboard.press("Space");
    await expect(box).toHaveAttribute("aria-checked", "false");
    // Clicking the label toggles it too (label association).
    await page.locator("label[for=gallery-unchecked]").click();
    await expect(box).toHaveAttribute("aria-checked", "true");
    const control = await box.boundingBox();
    expect(control?.width).toBeGreaterThanOrEqual(20);
    expect(control?.height).toBeGreaterThanOrEqual(20);
  });

  test("AC3-10 the disabled Checkbox does not toggle", async ({ page }) => {
    await page.goto(GALLERY);
    const box = page.locator("#gallery-disabled-checkbox");
    await expect(box).toBeDisabled();
    await box.click({ force: true, timeout: 1000 }).catch(() => undefined);
    await expect(box).toHaveAttribute("aria-checked", "false");
  });

  test("AC3-10 / ADR-007 no native checkbox is left in the page once it has hydrated", async ({
    page,
  }) => {
    await page.goto(GALLERY);
    // Radix renders its hidden form input during the server render (the CSP blocks its inline
    // style until NUT-15, ADR-007) and drops it at hydration when the checkbox is not in a form.
    // Wait for hydration (the toast button works), then no native checkbox may remain visible.
    await page.getByRole("button", { name: "Show a toast" }).click();
    await expect(page.locator("[data-sonner-toast]").first()).toBeVisible();
    const stray = page.locator("input[type=checkbox]");
    for (let index = 0; index < (await stray.count()); index += 1) {
      const input = stray.nth(index);
      expect(await input.isVisible(), `native checkbox ${String(index)}`).toBe(false);
    }
  });

  test("AC3-10 WCAG 2.5.8: every target is 24 by 24 px or has the spacing exception (checkbox, label, buttons, inputs)", async ({
    page,
  }) => {
    await page.goto(GALLERY);
    // Measure the hydrated page: before hydration the server-rendered hidden checkbox inputs have
    // no size yet (13 px native boxes under their inline style, which the CSP now allows).
    await waitForHydration(page);
    // Polled: Radix sizes its hidden checkbox input from a ResizeObserver after hydration, so for a
    // moment (seen in WebKit, about 1 run in 8) that input still has its default size.
    const measure = (): Promise<string[]> =>
      page.evaluate(() => {
        interface Target {
          name: string;
          x: number;
          y: number;
          w: number;
          h: number;
        }
        // Pointer targets are the controls themselves (what axe's target-size rule measures); a
        // label is not measured on its own, the control it names is.
        const selector = "main button, main a[href], main input:not([type=hidden])";
        const targets: Target[] = [...document.querySelectorAll(selector)]
          .filter((element) => getComputedStyle(element).visibility !== "hidden")
          .map((element) => {
            const box = element.getBoundingClientRect();
            return {
              name: `${element.tagName.toLowerCase()}#${element.id || element.getAttribute("for") || ""}`,
              x: box.x,
              y: box.y,
              w: box.width,
              h: box.height,
            };
          })
          .filter((target) => target.w > 0 && target.h > 0);
        const small = (target: Target): boolean => target.w < 24 || target.h < 24;
        const circle = (target: Target) => ({
          cx: target.x + target.w / 2,
          cy: target.y + target.h / 2,
          r: 12,
        });
        // Circle (diameter 24 centred on the target) against a rectangle or another circle.
        const hitsBox = (target: Target, other: Target): boolean => {
          const { cx, cy, r } = circle(target);
          const nx = Math.max(other.x, Math.min(cx, other.x + other.w));
          const ny = Math.max(other.y, Math.min(cy, other.y + other.h));
          return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r;
        };
        const hitsCircle = (target: Target, other: Target): boolean => {
          const a = circle(target);
          const b = circle(other);
          return (a.cx - b.cx) ** 2 + (a.cy - b.cy) ** 2 < (a.r + b.r) ** 2;
        };
        const contains = (outer: Target, inner: Target): boolean =>
          inner.x >= outer.x - 0.5 &&
          inner.y >= outer.y - 0.5 &&
          inner.x + inner.w <= outer.x + outer.w + 0.5 &&
          inner.y + inner.h <= outer.y + outer.h + 0.5;
        return targets
          .filter(small)
          .filter((target) =>
            targets.some(
              (other) =>
                other !== target &&
                !contains(other, target) &&
                !contains(target, other) &&
                (small(other) ? hitsCircle(target, other) : hitsBox(target, other)),
            ),
          )
          .map((target) => `${target.name} ${target.w.toFixed(0)}x${target.h.toFixed(0)}`);
      });
    await expect.poll(measure).toEqual([]);
  });
});

test.describe("AC-3: Form with react-hook-form and Zod (the `field` components)", () => {
  test("AC3-12 an invalid field shows a linked, announced message; submit moves focus to the first invalid field; a valid form raises the success toast", async ({
    page,
  }) => {
    await watchPage(page);
    await page.goto(GALLERY);
    const name = page.getByLabel("Display name");
    const email = page.getByLabel("Email");
    await expect(name).toHaveAttribute("aria-invalid", "true");
    const ids = ((await name.getAttribute("aria-describedby")) ?? "").split(" ");
    expect(ids).toHaveLength(2);
    for (const id of ids) await expect(page.locator(`[id="${id}"]`)).toBeVisible();
    await expect(page.locator(`[id="${ids[1] ?? ""}"]`)).toHaveAttribute("role", "alert");

    // Submitting with an invalid first field focuses it.
    await page.getByRole("button", { name: "Save" }).click();
    await expect(name).toBeFocused();

    // Fixing it removes the error and the extra describedby id.
    await name.fill("Alexandra");
    await expect(name).toHaveAttribute("aria-invalid", "false");
    // Retrying assertion (DEF-017): exactly one id, no space. A one-shot read raced the re-render in Firefox under load.
    await expect(name).toHaveAttribute("aria-describedby", /^\S+$/);

    // A second invalid field (email) is the next focus target and has its own message.
    await email.fill("not-an-email");
    await expect(email).toHaveAttribute("aria-invalid", "true");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(email).toBeFocused();
    const emailIds = ((await email.getAttribute("aria-describedby")) ?? "").split(" ");
    expect(emailIds).toHaveLength(2);
    await expect(page.locator(`[id="${emailIds[1] ?? ""}"]`)).not.toHaveText("");

    // Valid values submit and raise the toast.
    await email.fill("qa@example.com");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.locator("[data-sonner-toast]").first()).toBeVisible();
    await expect(name).toHaveAttribute("aria-invalid", "false");
    await expect(email).toHaveAttribute("aria-invalid", "false");
  });

  test("AC3-12 the form has autocomplete attributes and no placeholder-only labels", async ({
    page,
  }) => {
    await page.goto(GALLERY);
    // The server HTML holds three aria-hidden Radix checkbox "bubble" inputs without an id that
    // React removes at hydration; counting inputs before that is a race (DEF-008, recurred as
    // DEF-043 in WebKit under load). `waitForHydration` only sees that one button has props, which
    // can come before the whole document is committed, so wait for the committed root as well.
    await waitForAppReady(page);
    await waitForHydration(page);
    await expect(page.getByLabel("Display name")).toHaveAttribute("autocomplete", "nickname");
    await expect(page.getByLabel("Email")).toHaveAttribute("autocomplete", "email");
    // Polled with the same predicate and the same expected value: on a wrong page an input stays
    // unlabelled for good and the test still fails; only the moment before React replaced the server
    // markup is no longer read as a failure.
    await expect
      .poll(() =>
        page.evaluate(() =>
          [...document.querySelectorAll<HTMLInputElement>("main input")]
            .filter((input) => (input.labels?.length ?? 0) === 0)
            .map((input) => input.id),
        ),
      )
      .toEqual([]);
  });
});

test.describe("AC-3: Tooltip", () => {
  test("AC3-15 opens on hover and on keyboard focus, is linked to its trigger, closes on Esc, pointer leave and blur", async ({
    page,
  }) => {
    await page.goto(GALLERY);
    await waitForHydration(page);
    const trigger = page.getByRole("button", { name: "What is a tooltip?" });

    // Scroll first: a focus() that scrolls the page would close the tooltip (Radix closes on scroll).
    await trigger.scrollIntoViewIfNeeded();
    await trigger.hover();
    const tip = page.getByRole("tooltip");
    await expect(tip).toHaveText("A short hint on hover or keyboard focus.");
    // Radix links the trigger to the role=tooltip node while the tooltip is open.
    const describedBy = (await trigger.getAttribute("aria-describedby")) ?? "";
    expect(describedBy).not.toBe("");
    await expect(page.locator(`[id="${describedBy}"]`)).toHaveAttribute("role", "tooltip");
    // Radix keeps a tooltip open while the pointer crosses its grace area, so leave in steps.
    await page.mouse.move(2, 2, { steps: 12 });
    await expect(tip).toHaveCount(0);

    await openTooltipByFocus(trigger, tip);
    await expect(tip).toHaveText("A short hint on hover or keyboard focus.");
    await page.keyboard.press("Escape");
    await expect(tip).toHaveCount(0);

    await openTooltipByFocus(trigger, tip);
    await page.keyboard.press("Tab");
    await expect(tip).toHaveCount(0);
  });

  test("AC3-15 the trigger carries its own visible text: the tooltip is never the only carrier of information", async ({
    page,
  }) => {
    await page.goto(GALLERY);
    await expect(page.getByRole("button", { name: "What is a tooltip?" })).toHaveText(/\S/);
  });
});

test.describe("observations", () => {
  test.use({ javaScriptEnabled: false });

  test("AC4-08 JavaScript off: the page still renders readable content (observation, light page on a light system)", async ({
    page,
  }, testInfo) => {
    await page.goto(GALLERY);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const strayVisible = await page
      .locator("input[type=checkbox]")
      .evaluateAll(
        (elements) =>
          elements.filter(
            (element) =>
              element.getBoundingClientRect().width > 0 &&
              getComputedStyle(element).opacity !== "0",
          ).length,
      );
    testInfo.annotations.push({
      type: "observation",
      description: `JS off: ${String(strayVisible)} native checkbox input(s) visible next to the Radix ones (CSP blocks their inline style until ADR-007 lands in NUT-15)`,
    });
    await testInfo.attach("gallery-js-off", {
      body: await page.screenshot({ fullPage: false }),
      contentType: "image/png",
    });
    expect((await computed(page.locator("body"), ["background-color"]))["background-color"]).toBe(
      "rgb(246, 248, 251)",
    );
  });
});

test.describe("phone layout", () => {
  test.use({ viewport: PHONE });

  test("AC9-04 on a 360 px phone the form and cards stack and the Save button is reachable", async ({
    page,
  }) => {
    await page.goto(GALLERY);
    const save = page.getByRole("button", { name: "Save" });
    await save.scrollIntoViewIfNeeded();
    const box = await save.boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(PHONE.width);
    expect(box?.height).toBe(44);
  });
});
