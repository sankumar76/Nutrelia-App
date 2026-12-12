"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { isRegisterErrorKey, registerSchema } from "@/lib/contracts/auth";
import { zodFieldErrors } from "@/lib/contracts/field-errors";
import type { FieldErrors } from "@/lib/errors";
import { fail, type Result } from "@/lib/result";
import { registerUser, type RegisterFailure } from "@/server/services/auth-service";

// Thin by design (architecture section 10): Zod, then the service, then a `Result`. On success the
// session cookie is already set by Better Auth (`nextCookies()`), and the action redirects to the
// Diary. There is no guard here: registering is open to a guest by definition.

type Translate = (key: string) => string;

/** The texts of the message keys in `FieldErrors`; an unknown key (a schema bug) falls back. */
function toTexts(errors: FieldErrors, t: Translate): FieldErrors {
  return Object.fromEntries(
    Object.entries(errors).map(([field, keys]) => [field, keys.map((key) => textOf(key, t))]),
  );
}

function textOf(key: string, t: Translate): string {
  return isRegisterErrorKey(key) ? t(key) : t("validation");
}

/** Maps a refusal to the one `Result` the browser sees (AC-3, AC-5, AC-6; PO ruling 14729). */
function refusal(failure: RegisterFailure, t: Translate): Result<never> {
  switch (failure) {
    case "password_common":
      return fail("VALIDATION", t("validation"), { password: [t("passwordCommon")] });
    case "username_taken":
      return fail("VALIDATION", t("validation"), { username: [t("usernameTaken")] });
    case "account_conflict":
      // One code, one status, one text, no field: the same for an email that already has an account
      // and for any rejection that belongs to no field.
      return fail("CONFLICT", t("conflict"));
    case "internal":
      return fail("INTERNAL", t("internal"));
    default: {
      const unreachable: never = failure;
      return unreachable;
    }
  }
}

/**
 * Creates an account (AUTH-01, AUTH-02). The input is untrusted: it is validated again here with
 * the same schema the form uses, so a request that skips the browser gets the same answers (AC-7).
 * Never logs or returns the password or email.
 */
export async function registerAction(input: unknown): Promise<Result<never>> {
  const t = await getTranslations("Auth.register.errors");
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return fail("VALIDATION", t("validation"), toTexts(zodFieldErrors(parsed.error), t));
  }

  const outcome = await registerUser(parsed.data);
  if (!outcome.ok) return refusal(outcome.failure, t);

  // Outside any try/catch: `redirect` works by throwing.
  return redirect("/diary");
}
