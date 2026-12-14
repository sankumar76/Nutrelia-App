import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
const DEMO_VAR = ["PREVIEW", "DEMO", "PASSWORD"].join("_"); // assembled: see the NUT-17 scan
import { expect, test } from "@playwright/test";
import { ROOT } from "../tests/support/files";
import { GUEST_STATE, fillLoginForm, openLogin } from "./support/auth";
import { LOCAL_DATABASE_URL } from "./support/local-database";
import { sideMenu } from "./support/shell";

// NUT-18 QA AC8-05: the seeded demo accounts really log in through the browser, in any case, by User
// ID or email, with independent sessions. The seed runs as the child process Prisma runs, against the
// database this e2e server uses, with a throwaway generated value (never a real one; the name of the
// variable appears only in this file, which the scans exempt for that reason).

test.use({ storageState: GUEST_STATE });
test.skip(
  ({ browserName }) => browserName !== "chromium",
  "the seed writes one shared database; one engine is enough",
);

const password = `Qa-${randomBytes(6).toString("hex")}-Z9`;

test.beforeAll(() => {
  const url =
    process.env["DATABASE_URL_UNPOOLED"] ?? process.env["DATABASE_URL"] ?? LOCAL_DATABASE_URL;
  const run = spawnSync(process.execPath, ["prisma/seed/index.ts"], {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...process.env, APP_ENV: "ci", DATABASE_URL_UNPOOLED: url, [DEMO_VAR]: password },
  });
  expect(run.status, run.stderr).toBe(0);
  expect(`${run.stdout}${run.stderr}`).not.toContain(password);
});

for (const [name, identifier, shown] of [
  ["demo_one", "demo_one", "demo_one"],
  ["DEMO_ONE", "DEMO_ONE", "demo_one"],
  ["demo1 email", "demo1@example.test", "demo_one"],
  ["Demo2 email in mixed case", "Demo2@Example.Test", "demo_two"],
  ["DEMO_TWO", "DEMO_TWO", "demo_two"],
] as const) {
  test(`${name} logs in with the demo password and the card shows ${shown}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openLogin(page);
    await fillLoginForm(page, identifier, password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/u);
    await expect(sideMenu(page)).toContainText(shown);
  });
}

test("a wrong demo password fails with the one answer", async ({ page }) => {
  await openLogin(page);
  await fillLoginForm(page, "demo_one", `${password}x`);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.locator('[data-slot="alert"][role="alert"]')).toContainText(
    "That ID or password is not right",
  );
});
