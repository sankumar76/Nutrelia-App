import { writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { isSessionCookie, registerThroughForm, uniqueCredentials } from "../support/auth";

// Makes the one signed-in session of the `nfr.yml` Lighthouse pass (C51, architecture section 7):
// registers a throwaway user through the real form (the path `e2e/global-setup.ts` uses) and saves
// the session as a `Cookie: name=value` line, the file format `curl -H @file` and
// `scripts/nfr-lighthouse.ts` read. The file path comes from NFR_COOKIE_FILE. The value is never
// printed or put in an assertion message.
test("NFR session: register through the real form and save the session cookie", async ({
  page,
  context,
}) => {
  const file = process.env["NFR_COOKIE_FILE"];
  if (file === undefined || file === "") throw new Error("NFR_COOKIE_FILE is not set.");

  await registerThroughForm(page, uniqueCredentials("nfr"));

  const session = (await context.cookies()).find((cookie) => isSessionCookie(cookie.name));
  expect(session, "registering should have set the session cookie").toBeDefined();
  if (session === undefined) return;
  writeFileSync(file, `Cookie: ${session.name}=${session.value}\n`, { mode: 0o600 });
});
