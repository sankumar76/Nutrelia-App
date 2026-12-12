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
  it.each(TABLE)(
    "AC-3/4/5 $transport on $appEnv: copy=$copy, mailbox open=$open",
    ({ transport, appEnv, copy, open }) => {
      expect(copiesToOutbox({ EMAIL_TRANSPORT: transport, APP_ENV: appEnv })).toBe(copy);
      expect(isMailboxOpen({ EMAIL_TRANSPORT: transport, APP_ENV: appEnv })).toBe(open);
    },
  );
});
