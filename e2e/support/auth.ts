import { randomBytes } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { waitForAppReady } from "./app-ready";

// Shared by the signed-in specs. The session of every spec except the guest ones comes from
// `auth.setup.ts`, which registers one user through the real form and saves its cookies here.

/** Where the setup project saves the signed-in browser state (gitignored). */
export const AUTH_STATE_PATH = "playwright/.auth/user.json";

/** A browser state with no cookies: a guest, whatever the project's default state is. */
export const GUEST_STATE = { cookies: [], origins: [] };

/** A password that is long, mixed and not on the common list. Test data only. */
export const STRONG_PASSWORD = "Tr0ub4dor&3 horse";

export interface Credentials {
  readonly username: string;
  readonly email: string;
  readonly password: string;
}

/** A User ID and email nobody has used. `example.test` never receives mail. */
export function uniqueCredentials(prefix = "e2e"): Credentials {
  const id = randomBytes(5).toString("hex");
  return {
    username: `${prefix}_${id}`,
    email: `${prefix}.${id}@example.test`,
    password: STRONG_PASSWORD,
  };
}

/** Opens /register and waits until the form is interactive. */
export async function openRegister(page: Page): Promise<void> {
  await page.goto("/register");
  await waitForAppReady(page);
}

/** Fills the three fields by their labels, as a person would. */
export async function fillRegisterForm(page: Page, credentials: Credentials): Promise<void> {
  await page.getByLabel("User ID").fill(credentials.username);
  await page.getByLabel("Email").fill(credentials.email);
  await page.getByLabel("Password", { exact: true }).fill(credentials.password);
}

/** Registers through the real page and waits for the Diary. */
export async function registerThroughForm(page: Page, credentials: Credentials): Promise<void> {
  await openRegister(page);
  await fillRegisterForm(page, credentials);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/diary\/\d{4}-\d{2}-\d{2}$/);
}
