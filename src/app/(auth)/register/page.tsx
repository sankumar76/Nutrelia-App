import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageHeading } from "@/components/app-shell/page-heading";
import { loadCheckEmailLabels } from "@/components/auth/load-verification-labels";
import type { RegisterFormLabels } from "@/components/auth/register-labels";
import { RegisterLoginLink } from "@/components/auth/register-login-link";
import { RegisterScreen } from "@/components/auth/register-screen";
import { signedInTarget } from "@/lib/safe-next";
import { getSessionUser } from "@/server/auth/guards";
import { isTestMailboxActive } from "@/server/services/mail-delivery";

interface RegisterPageProps {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** "Create account | Nutrelia": the template adds the app name (UX section 4.4). */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth.register");
  return { title: t("documentTitle") };
}

/** The five strength-meter texts, each already "Strength: {level}" (the form has no i18n provider). */
async function loadStrengthText(): Promise<RegisterFormLabels["strength"]["text"]> {
  const t = await getTranslations("Auth.register");
  const strengthText = (level: string) => t("strength.prefix", { level });
  return {
    empty: strengthText(t("strength.empty")),
    weak: strengthText(t("strength.weak")),
    fair: strengthText(t("strength.fair")),
    good: strengthText(t("strength.good")),
    strong: strengthText(t("strength.strong")),
  };
}

/**
 * Every string the form shows, from `en.json`, as one plain object for the Client Component (PRF-07).
 * Over 40 lines by design: it is a data mapping with no branches.
 */
async function loadLabels(): Promise<RegisterFormLabels> {
  const t = await getTranslations("Auth.register");
  const auth = await getTranslations("Auth");
  // Written out key by key, so a key added to the contract without a text fails to compile.
  const errors: RegisterFormLabels["errors"] = {
    usernameInvalid: t("errors.usernameInvalid"),
    usernameTaken: t("errors.usernameTaken"),
    emailInvalid: t("errors.emailInvalid"),
    dateOfBirthInvalid: t("errors.dateOfBirthInvalid"),
    passwordRules: t("errors.passwordRules"),
    passwordTooLong: t("errors.passwordTooLong"),
    passwordCommon: t("errors.passwordCommon"),
    consentUnticked: t("errors.consentUnticked"),
  };
  // PLACEHOLDER-LEGAL: the consent wording is not approved (see `Legal` in `en.json`).
  const consent = await getTranslations("Legal.consent");

  return {
    username: { label: t("fields.username.label"), hint: t("fields.username.hint") },
    email: { label: t("fields.email.label") },
    dateOfBirth: {
      label: t("fields.dateOfBirth.label"),
      hint: t("fields.dateOfBirth.hint"),
    },
    password: {
      label: t("fields.password.label"),
      hint: t("fields.password.hint"),
      show: t("fields.password.show"),
    },
    strength: { label: t("strength.label"), text: await loadStrengthText() },
    consent: {
      label: consent("label"),
      descriptionBefore: consent("descriptionBefore"),
      link: consent("link"),
      descriptionAfter: consent("descriptionAfter"),
    },
    allRequired: auth("allFieldsRequired"),
    submit: t("submit"),
    submitting: t("submitting"),
    summaryTitle: t("summaryTitle"),
    errors,
    underAge: t("errors.underAge"),
    validation: t("errors.validation"),
    conflict: t("errors.conflict"),
    rateLimited: t("errors.rateLimited"),
    internal: t("errors.internal"),
  };
}

/**
 * SCR-02 Register (AUTH-01, AUTH-02). A signed-in visitor is sent on before any form renders: to the
 * safe `next` if there is one, else to the Diary (UX section 4.4). A cookie whose session no longer
 * exists counts as signed out and sees the form. After a sign-up the form is replaced in place by
 * Check your email (NUT-117): sign-up never signs anyone in.
 */
export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  if ((await getSessionUser()) !== null) {
    const { next } = await searchParams;
    redirect(signedInTarget(Array.isArray(next) ? next[0] : next));
  }

  const t = await getTranslations("Auth.register");
  const labels = await loadLabels();

  return (
    <RegisterScreen
      heading={<PageHeading>{t("title")}</PageHeading>}
      footer={
        <p className="text-center text-sm">
          {t("login.prompt")} <RegisterLoginLink>{t("login.link")}</RegisterLoginLink>
        </p>
      }
      labels={labels}
      checkEmail={await loadCheckEmailLabels()}
      showMailboxNote={isTestMailboxActive()}
    />
  );
}
