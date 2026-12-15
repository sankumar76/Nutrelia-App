import type { Browser, Page } from "@playwright/test";
import messages from "../../src/messages/en.json" with { type: "json" };
import { GUEST_STATE, registerThroughForm, type Credentials } from "./auth";

// Pieces the NUT-18 log-in and log-out specs share (split by acceptance criteria, STD-04).

export const t = messages.Auth.login;
export const DIARY_URL = /\/diary\/\d{4}-\d{2}-\d{2}$/;

/** Registers a user in its own clean browser context, so the page under test stays a guest. */
export async function registerElsewhere(
  browser: Browser,
  baseURL: string | undefined,
  credentials: Credentials,
): Promise<void> {
  const context = await browser.newContext({ baseURL: baseURL ?? "", storageState: GUEST_STATE });
  const page = await context.newPage();
  await registerThroughForm(page, credentials);
  await context.close();
}

export async function submit(page: Page): Promise<void> {
  await page.getByRole("button", { name: t.submit }).click();
}
