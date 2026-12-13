import { chromium, type FullConfig } from "@playwright/test";
import {
  AUTH_STATE_PATH,
  registerThroughForm,
  rememberSetupUsername,
  uniqueCredentials,
} from "./support/auth";

/**
 * Runs once, after the web server is up and before any project: registers a throwaway user through
 * the real form (so the register flow runs on every e2e run) and saves its cookies. Every browser
 * project starts signed in from that file; a spec that needs a guest says so (`GUEST_STATE`). One
 * Chromium registration is enough: the session cookie is the same for every browser.
 */
export default async function globalSetup(config: FullConfig): Promise<void> {
  const baseURL = config.projects[0]?.use.baseURL;
  if (baseURL === undefined) throw new Error("The Playwright config has no baseURL.");
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ baseURL });
    const page = await context.newPage();
    const credentials = uniqueCredentials("setup");
    await registerThroughForm(page, credentials);
    rememberSetupUsername(credentials.username);
    await context.storageState({ path: AUTH_STATE_PATH });
    await context.close();
  } finally {
    await browser.close();
  }
}
