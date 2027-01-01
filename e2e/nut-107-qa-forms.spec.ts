import { expect, test, type Page } from "@playwright/test";
import messages from "../src/messages/en.json" with { type: "json" };
import {
  CONSENT_ERROR,
  CONSENT_LABEL,
  LINE,
  LIVE_ROLES,
  LOGIN_LABELS,
  MESSAGES_4_4,
  REGISTER_LABELS,
} from "../tests/acceptance/nut-107/oracle";
import { GUEST_STATE, formAlert, openLogin, openRegister } from "./support/auth";
import { blockingViolations, describeViolations, scanPage } from "./support/axe";
import { measureOverflow, overflowProblem } from "./support/overflow";
import { SCHEMES, expectSchemeApplied } from "./support/theme";

// NUT-107 QA, black box on the real Register and Log in pages (AC-1, AC-2, AC-3, AC-5), all engines
// (rendering and DOM checks, architecture 9.2 tactic 2). docs/07-qa/NUT-107-test-cases.md. The oracle
// is QA's own (tests/acceptance/nut-107/oracle.ts), not the product's text. By the NUT-115 overlap
// rule this file asserts no px value; sizes are in e2e/nut-107-115-qa-combined.spec.ts.

test.use({ storageState: GUEST_STATE });

const FORMS = [
  {
    name: "Register",
    path: "/register",
    open: openRegister,
    labels: [...REGISTER_LABELS, CONSENT_LABEL],
    submit: messages.Auth.register.submit,
    show: messages.Auth.register.fields.password.show,
    firstLabel: "User ID",
    controls: [
      "User ID",
      "Email",
      "Date of birth",
      "Password",
      "Show password",
      CONSENT_LABEL,
      "Create account",
    ],
    emptyMessages: [
      MESSAGES_4_4.username,
      MESSAGES_4_4.email,
      MESSAGES_4_4.dateOfBirth,
      MESSAGES_4_4.password,
      CONSENT_ERROR,
    ],
  },
  {
    name: "Log in",
    path: "/login",
    open: openLogin,
    labels: LOGIN_LABELS,
    submit: messages.Auth.login.submit,
    show: messages.Auth.login.fields.password.show,
    firstLabel: "User ID or email",
    controls: ["User ID or email", "Password", "Show password", "Log in"],
    emptyMessages: [MESSAGES_4_4.identifier, MESSAGES_4_4.loginPassword],
  },
] as const;

const lineOf = (page: Page) => page.getByText(LINE, { exact: true });
const submitOf = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

for (const form of FORMS) {
  test.describe(`${form.name}: aria-required (AC-1, AC-2)`, () => {
    test("AC1-05 exactly the required inputs carry aria-required=true, nothing else does", async ({
      page,
    }) => {
      await form.open(page);
      const marked = await page.locator("[aria-required]").evaluateAll((nodes) =>
        nodes.map((node) => ({
          tag: node.tagName,
          value: node.getAttribute("aria-required"),
          role: node.getAttribute("role"),
        })),
      );
      expect(marked).toHaveLength(form.labels.length);
      // Inputs, and the consent tick box (a `role="checkbox"` button, NUT-119).
      for (const entry of marked) {
        expect(entry.value).toBe("true");
        expect(entry.tag === "INPUT" || entry.role === "checkbox", entry.tag).toBe(true);
      }
      for (const label of form.labels) {
        const input = page.getByLabel(label, { exact: true });
        await expect(input, label).toHaveCount(1);
        await expect(input, label).toHaveAttribute("aria-required", "true");
      }
    });

    test("AC1-06 the attribute survives typing, an error summary, reveal and hide, blur and refocus", async ({
      page,
    }) => {
      await form.open(page);
      const all = async (): Promise<string[]> =>
        page
          // The tick box is a button; its hidden mirror input is not a control.
          .locator("input:not([aria-hidden='true']), [role='checkbox']")
          .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("aria-required") ?? "absent"));
      const expected = form.labels.map(() => "true");
      const first = page.getByLabel(form.firstLabel, { exact: true });
      await first.fill("qa107_x");
      expect(await all()).toEqual(expected);
      await first.fill("");
      await first.blur();
      expect(await all()).toEqual(expected);
      await submitOf(page, form.submit).click();
      await expect(formAlert(page)).toBeVisible();
      await expect(first).toHaveAttribute("aria-invalid", "true");
      expect(await all()).toEqual(expected);
      const password = page.getByLabel("Password", { exact: true });
      await page.getByRole("button", { name: form.show, exact: true }).click();
      await expect(password).toHaveAttribute("type", "text");
      expect(await all()).toEqual(expected);
      await page.getByRole("button", { name: form.show, exact: true }).click();
      await expect(password).toHaveAttribute("type", "password");
      await password.focus();
      await first.focus();
      expect(await all()).toEqual(expected);
    });

    test("AC1-07 not the native attribute: noValidate, no :required, no browser bubble, only the 4.4 messages", async ({
      page,
    }) => {
      await form.open(page);
      const facts = await page.locator("form[novalidate]").evaluate((element) => {
        const form = element as HTMLFormElement;
        const inputs = [...form.querySelectorAll("input")];
        return {
          noValidate: form.noValidate,
          nativeRequired: inputs.filter((input) => input.required).length,
          requiredMatches: document.querySelectorAll(":required").length,
          valid: form.checkValidity(),
        };
      });
      expect(facts).toEqual({
        noValidate: true,
        nativeRequired: 0,
        requiredMatches: 0,
        valid: true,
      });
      await page.evaluate(() => {
        Reflect.set(window, "qaInvalid", 0);
        document.addEventListener(
          "invalid",
          () => {
            Reflect.set(window, "qaInvalid", Number(Reflect.get(window, "qaInvalid")) + 1);
          },
          true,
        );
      });
      await submitOf(page, form.submit).click();
      await expect(formAlert(page)).toBeVisible();
      expect(await page.evaluate(() => String(Reflect.get(window, "qaInvalid")))).toBe("0");
    });

    test("AC2-02 the show/hide button never carries aria-required, before or after a toggle", async ({
      page,
    }) => {
      await form.open(page);
      const button = page.getByRole("button", { name: form.show, exact: true });
      await expect(button).not.toHaveAttribute("aria-required", /.*/);
      await expect(button).toHaveAttribute("aria-pressed", "false");
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await expect(button).not.toHaveAttribute("aria-required", /.*/);
      await expect(button).toHaveAccessibleName(form.show);
    });
  });

  test.describe(`${form.name}: the all-required line (AC-3)`, () => {
    test("AC3-01 AC3-03 one plain paragraph inside the form, directly above the first field, not live, not focusable", async ({
      page,
    }) => {
      await form.open(page);
      await expect(lineOf(page)).toHaveCount(1);
      const facts = await lineOf(page).evaluate(
        (line, liveRoles: string[]) => {
          const form = line.closest("form");
          const first = form?.querySelector("input") ?? null;
          const next = line.nextElementSibling;
          const ancestors: Element[] = [];
          for (let node: Element | null = line; node !== null; node = node.parentElement) {
            ancestors.push(node);
          }
          return {
            tag: line.tagName,
            inForm: form !== null,
            nextHoldsFirstInput: next !== null && first !== null && next.contains(first),
            prevIsNull: line.previousElementSibling === null,
            live: ancestors.some(
              (node) =>
                liveRoles.includes(node.getAttribute("role") ?? "") ||
                !["", "off"].includes(node.getAttribute("aria-live") ?? ""),
            ),
            attributes: [...line.attributes]
              .map((attribute) => attribute.name)
              .filter((name) => name !== "class"),
            focusable: line.matches("a, button, label, legend, [tabindex]"),
            hidden: ancestors.some((node) => node.getAttribute("aria-hidden") === "true"),
          };
        },
        [...LIVE_ROLES],
      );
      expect(facts).toEqual({
        tag: "P",
        inForm: true,
        nextHoldsFirstInput: true,
        prevIsNull: true,
        live: false,
        attributes: [],
        focusable: false,
        hidden: false,
      });
    });

    for (const scheme of SCHEMES) {
      test.describe(scheme, () => {
        test.use({ colorScheme: scheme });

        test(`AC3-04 ${scheme}: the line has the label text colour, not the hint colour, and no asterisk`, async ({
          page,
        }) => {
          await form.open(page);
          await expectSchemeApplied(page, scheme);
          const colour = (selector: string) =>
            page
              .locator(selector)
              .first()
              .evaluate((el) => getComputedStyle(el).color);
          const line = await lineOf(page).evaluate((el) => getComputedStyle(el).color);
          expect(line).toBe(await colour("label"));
          if (form.name === "Register") {
            const hint = await page
              .locator('[data-slot="field-description"]')
              .first()
              .evaluate((el) => getComputedStyle(el).color);
            expect(line, "the line is not the muted hint colour").not.toBe(hint);
          }
          const text = await page.locator("form").innerText();
          expect(text).not.toContain("*");
          expect(await page.locator("form abbr, form sup").count()).toBe(0);
          const star = await page
            .locator("form label, form input")
            .evaluateAll((nodes) =>
              nodes.some((node) =>
                ["::before", "::after"].some((pseudo) =>
                  getComputedStyle(node, pseudo).content.includes("*"),
                ),
              ),
            );
          expect(star).toBe(false);
          for (const label of form.labels) {
            await expect(page.getByLabel(label, { exact: true })).toHaveCount(1);
          }
        });

        test(`AC5-04 ${scheme}: axe has 0 serious or critical, and no aria-allowed-attr at all, default and with the summary`, async ({
          page,
        }) => {
          for (const width of [360, 1280]) {
            await page.setViewportSize({ width, height: 900 });
            await form.open(page);
            await expectSchemeApplied(page, scheme);
            const check = async (state: string): Promise<void> => {
              const results = await scanPage(page);
              const blocking = blockingViolations(results);
              expect(
                blocking,
                `${state} at ${String(width)}\n${describeViolations(blocking)}`,
              ).toEqual([]);
              expect(
                results.violations.filter((violation) => violation.id === "aria-allowed-attr"),
                `${state} at ${String(width)}: aria-allowed-attr (R-2 for date and password)`,
              ).toEqual([]);
            };
            await check("default");
            await submitOf(page, form.submit).click();
            await expect(formAlert(page)).toBeVisible();
            await check("summary");
          }
        });
      });
    }

    test("AC3-05 with the summary: summary first, the line second, then the first field; one line, also after a second submit", async ({
      page,
    }) => {
      await form.open(page);
      for (let round = 0; round < 2; round += 1) {
        await submitOf(page, form.submit).click();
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
                    : child.querySelector("input") !== null
                      ? "field"
                      : child.tagName,
              ),
          );
        expect(order, `round ${String(round)}`).toEqual(["summary", "line", "field"]);
        await expect(lineOf(page)).toHaveCount(1);
        expect(await formAlert(page).locator(`text=${LINE}`).count()).toBe(0);
      }
    });

    test("AC3-06 a field error without the summary does not move or remove the line", async ({
      page,
    }) => {
      await form.open(page);
      const first = page.getByLabel(form.firstLabel, { exact: true });
      await first.focus();
      await first.blur();
      await expect(lineOf(page)).toHaveCount(1);
      await expect(lineOf(page)).toBeVisible();
    });

    test("AC3-05 the line count stays 1 across client navigation between the two forms", async ({
      page,
    }) => {
      await form.open(page);
      const other = FORMS.find((candidate) => candidate.path !== form.path);
      if (other === undefined) throw new Error("no second form");
      const link = page.locator(`main a[href="${other.path}"]`).first();
      if ((await link.count()) === 0) test.skip(true, "no in-page link to the other form");
      await link.click();
      await page.waitForURL(`**${other.path}`);
      await expect(lineOf(page)).toHaveCount(1);
    });
  });

  test.describe(`${form.name}: behaviour unchanged (AC-5)`, () => {
    test("AC5-01 an empty submit shows exactly the 4.4 messages, in order", async ({ page }) => {
      await form.open(page);
      await submitOf(page, form.submit).click();
      const items = formAlert(page).locator("li");
      await expect(items).toHaveCount(form.emptyMessages.length);
      // Each summary item is "<field label>: <message>"; the message text itself is the 4.4 text.
      // The consent tick box lists its message alone (NUT-119, UX 4.9.2).
      const texts = await items.allInnerTexts();
      expect(texts).toEqual(
        form.labels.map((label, index) => {
          const message = form.emptyMessages[index] ?? "";
          return label === CONSENT_LABEL ? message : `${label}: ${message}`;
        }),
      );
    });

    test("AC5-03 no field is focused on load; an empty submit focuses the first invalid field", async ({
      page,
    }) => {
      await form.open(page);
      expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
      await submitOf(page, form.submit).click();
      await expect(formAlert(page)).toBeVisible();
      await expect(page.getByLabel(form.firstLabel, { exact: true })).toBeFocused();
    });

    test("AC5-02 Tab reaches the controls in the documented order and never stops on the line", async ({
      page,
    }) => {
      await form.open(page);
      const seen: string[] = [];
      for (let press = 0; press < 16 && seen.at(-1) !== form.controls.at(-1); press += 1) {
        await page.keyboard.press("Tab");
        const stop = await page.evaluate((line) => {
          const el = document.activeElement;
          if (el === null || el === document.body) return "body";
          if (el.textContent.trim() === line) return "THE LINE";
          const label =
            el instanceof HTMLInputElement || el instanceof HTMLButtonElement
              ? el.labels?.[0]?.textContent
              : undefined;
          return (el.getAttribute("aria-label") ?? label ?? el.textContent).trim();
        }, LINE);
        if (seen.at(-1) !== stop) seen.push(stop);
      }
      expect(seen).not.toContain("THE LINE");
      // Links (skip link, the other form's link) are skipped by WebKit's Tab; the controls are not.
      expect(seen.filter((stop) => (form.controls as readonly string[]).includes(stop))).toEqual([
        ...form.controls,
      ]);
    });

    test("AC5-06 no sideways scroll at 320 px with the line and the summary shown", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      await form.open(page);
      expect(overflowProblem(await measureOverflow(page))).toBeUndefined();
      await submitOf(page, form.submit).click();
      await expect(formAlert(page)).toBeVisible();
      expect(overflowProblem(await measureOverflow(page))).toBeUndefined();
    });
  });

  test.describe(`${form.name}: server markup and accessibility tree (Chromium only)`, () => {
    test("AC1-09 the raw server HTML already has aria-required on each input and the line once", async ({
      request,
      browserName,
    }) => {
      test.skip(
        browserName !== "chromium",
        "request-only check runs once (architecture 9.2 tactic 2)",
      );
      const html = await (await request.get(form.path)).text();
      expect(html.match(/aria-required="true"/g)).toHaveLength(form.labels.length);
      // The sentence also sits once in the inline RSC payload, so count the rendered paragraph.
      expect(html.match(/<p[^>]*>All fields are required\.<\/p>/g)).toHaveLength(1);
    });

    test("AC1-08 the accessibility tree reports required on each input and not on the show/hide button", async ({
      page,
      browserName,
    }) => {
      test.skip(browserName !== "chromium", "CDP accessibility tree is Chromium only");
      await form.open(page);
      const client = await page.context().newCDPSession(page);
      const { nodes } = (await client.send("Accessibility.getFullAXTree")) as {
        nodes: {
          role?: { value?: string };
          name?: { value?: string };
          properties?: { name: string; value: { value: unknown } }[];
          ignored?: boolean;
        }[];
      };
      const named = (name: string) =>
        nodes.filter((node) => node.name?.value === name && node.ignored !== true);
      const requiredOf = (name: string): boolean =>
        named(name).some((node) =>
          node.properties?.some(
            (property) => property.name === "required" && property.value.value === true,
          ),
        );
      for (const label of form.labels) {
        const detail = named(label).map(
          (node) =>
            `${node.role?.value ?? "?"}[${(node.properties ?? []).map((p) => p.name + "=" + String(p.value.value)).join(",")}]`,
        );
        test
          .info()
          .annotations.push({ type: "ax", description: `${label}: ${detail.join(" | ")}` });
        // type=date has no ARIA role that takes "required" in Chromium's tree: recorded, the DOM
        // attribute itself is asserted in AC1-05 (ux-expert ruling, Jira comment 15281).
        // The consent tick box (NUT-119) is the other gap: Chromium's tree reports no "required"
        // for a checkbox, whatever `aria-required` says. The node is checked to be a named
        // checkbox here, and its DOM attribute in AC1-05; a screen-reader check is still open.
        if (label === CONSENT_LABEL) {
          expect(named(label).map((node) => node.role?.value)).toContain("checkbox");
        } else if (label !== "Date of birth") {
          expect(requiredOf(label), label).toBe(true);
        }
      }
      expect(requiredOf(form.show)).toBe(false);
    });
  });
}
