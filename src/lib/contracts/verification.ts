import { z } from "@/lib/zod-config";
import { emailSchema } from "./auth";

// The contracts of the email verification actions (AUTH-03). The messages are KEYS of
// `Auth.register.errors` in `en.json`, the same as sign-up, because the rule is the same.

/** Longest token accepted (architecture section 8, rule 2): a verification JWT is far shorter. */
export const TOKEN_MAX_LENGTH = 2_048;

/** The shape of a JWT: three non-empty base64url parts. Its signature is checked by the library. */
const JWT_SHAPE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

/** Input of `verifyEmailAction`. */
export const verifyEmailSchema = z.object({
  token: z.string().max(TOKEN_MAX_LENGTH).regex(JWT_SHAPE),
});

/** Input of `resendVerificationAction` for a guest; surrounding spaces are not part of an address. */
export const resendVerificationSchema = z.object({
  email: z.string({ error: "emailInvalid" }).trim().pipe(emailSchema),
});

export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>;
