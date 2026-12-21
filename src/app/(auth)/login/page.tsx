import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PageHeading } from "@/components/app-shell/page-heading";
import { LoginForm } from "@/components/auth/login-form";
import type { LoginFormLabels } from "@/components/auth/login-labels";
import { postLoginPath, REGISTER_PATH, safeNextPath } from "@/lib/safe-next";
import { getSessionUser } from "@/server/auth/guards";

interface LoginPageProps {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** "Log in | Nutrelia": the template adds the app name (UX section 4.4). */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth.login");
  return { title: t("documentTitle") };
}

/** Every string the form shows, from `en.json`, as one plain object for the Client Component (PRF-07). */
async function loadLabels(): Promise<LoginFormLabels> {
  const t = await getTranslations("Auth.login");
  const shared = await getTranslations("Auth");
  // Written out key by key, so a key added to the contract without a text fails to compile.
  const errors: LoginFormLabels["errors"] = {
    identifierRequired: t("errors.identifierRequired"),
    passwordRequired: t("errors.passwordRequired"),
  };
  return {
    identifier: { label: t("fields.identifier.label") },
    password: { label: t("fields.password.label"), show: t("fields.password.show") },
    allRequired: shared("allFieldsRequired"),
    submit: t("submit"),
    submitting: t("submitting"),
    summaryTitle: t("summaryTitle"),
    errors,
    invalidCredentials: t("errors.invalidCredentials"),
    rateLimited: t("errors.rateLimited"),
    internal: t("errors.internal"),
  };
}

/**
 * SCR-04 Log in (AUTH-10, AUTH-11). A signed-in visitor is sent on before any form renders: to the
 * safe `next` if there is one, else to the Diary (UX section 4.4). A cookie whose session no longer
 * exists counts as signed out and sees the form. There is no "Keep me signed in" and no "Forgot
 * password" link yet (AUTH-07, AUTH-04); the locked state (AUTH-06) is in the form.
 */
export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { next: rawNext } = await searchParams;
  const next = Array.isArray(rawNext) ? rawNext[0] : rawNext;

  if ((await getSessionUser()) !== null) redirect(postLoginPath(next));

  const t = await getTranslations("Auth.login");
  const labels = await loadLabels();

  return (
    <>
      <PageHeading>{t("title")}</PageHeading>
      <LoginForm labels={labels} {...optionalNext(next)} />
      <p className="text-center text-sm">
        {t("register.prompt")}{" "}
        <Link
          href={REGISTER_PATH}
          className="text-brand-ink inline-flex min-h-(--tap) items-center font-semibold underline underline-offset-4"
        >
          {t("register.link")}
        </Link>
      </p>
    </>
  );
}

/** The form's `next` prop: a same-site path, or no prop at all. */
function optionalNext(value: string | undefined): { next?: string } {
  const safe = safeNextPath(value);
  return safe === undefined ? {} : { next: safe };
}
