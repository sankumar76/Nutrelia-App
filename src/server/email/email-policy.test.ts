import { describe, expect, it } from "vitest";
import { copiesToOutbox, isMailboxOpen } from "./email-policy";

// The decision table of NUT-13 (AC-3, AC-4, AC-5): EMAIL_TRANSPORT x APP_ENV.
const TABLE = [
  { transport: "outbox", appEnv: "local", copy: false, open: true },
  { transport: "outbox", appEnv: "ci", copy: false, open: true },
  { transport: "outbox", appEnv: "preview", copy: false, open: true },
  { transport: "resend", appEnv: "local", copy: false, open: false },
  { transport: "resend", appEnv: "ci", copy: false, open: false },
  { transport: "resend", appEnv: "preview", copy: true, open: true },
] as const;

describe("email policy", () => {
  // SEC-01: the gate needs an allow-listed APP_ENV, so a future `production` stays closed whatever
  // the transport says. The cast stands in for a value the schema does not allow yet.
  it.each(["outbox", "resend"] as const)(
    "SEC-01 keeps the mailbox closed for an APP_ENV outside the allow-list (%s)",
    (transport) => {
      // cast: the enum has no production value yet; the case proves the gate does not rely on that.
      const appEnv = "production" as never;
      expect(isMailboxOpen({ EMAIL_TRANSPORT: transport, APP_ENV: appEnv })).toBe(false);
      expect(copiesToOutbox({ EMAIL_TRANSPORT: transport, APP_ENV: appEnv })).toBe(false);
    },
  );

  it.each(TABLE)(
    "AC-3/4/5 $transport on $appEnv: copy=$copy, mailbox open=$open",
    ({ transport, appEnv, copy, open }) => {
      expect(copiesToOutbox({ EMAIL_TRANSPORT: transport, APP_ENV: appEnv })).toBe(copy);
      expect(isMailboxOpen({ EMAIL_TRANSPORT: transport, APP_ENV: appEnv })).toBe(open);
    },
  );
});
