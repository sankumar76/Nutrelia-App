import { z } from "@/lib/zod-config";

// The log-in form's contract, shared by the browser (`zodFormResolver`) and the Server Action
// (architecture section 10, UI rule 1). It holds only what the form can tell the person before the
// server looks at the account: that something was typed. Whether the ID or email has the right
// shape is decided by the service, so a wrong shape gets the same answer as a wrong password
// (AC-3). The messages are KEYS of `Auth.login.errors` in `en.json` (NFR-10).

// Re-exported so the server side keeps one import path for the whole contract.
export * from "./login-fields";

// The identifier is trimmed (a pasted address often carries a space). The password never is: a
// leading or trailing space is part of it (WCAG 3.3.8). There is deliberately no maximum here: an
// over-long value is sent to the server, which answers it with the wrong-credentials text and no
// hashing (UX section 4.4), so the form never reveals a limit.
const identifier = z
  .string({ error: "identifierRequired" })
  .trim()
  .min(1, { error: "identifierRequired" });
const password = z.string({ error: "passwordRequired" }).min(1, { error: "passwordRequired" });

/**
 * Input of `loginAction`. `next` is where to go afterwards. It is untrusted (it comes from the
 * address bar) and is checked again on the server by `safeNextPath`. A value that is not a string is
 * dropped, not an error: the person has done nothing wrong, and the answer is the Diary (AC-5).
 */
export const loginSchema = z.object({
  identifier,
  password,
  next: z.string().optional().catch(undefined),
});

export type LoginInput = z.infer<typeof loginSchema>;

/** The values the form itself holds; `next` is carried by the form component, not typed. */
export const loginFormSchema = loginSchema.omit({ next: true });
export type LoginFormValues = z.infer<typeof loginFormSchema>;
