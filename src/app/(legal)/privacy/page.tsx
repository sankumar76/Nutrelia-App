import { TriangleAlertIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PageHeading } from "@/components/app-shell/page-heading";
import { loadNoticeSections, type NoticeSection } from "@/components/legal/privacy-sections";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { CONSENT_VERSION } from "@/config/consent";
import { LOGIN_PATH, REGISTER_PATH } from "@/lib/safe-next";
import { getSessionUser } from "@/server/auth/guards";

/** "Privacy notice | Nutrelia": the template adds the app name (UX section 4.4). */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Privacy");
  return { title: t("documentTitle") };
}

/** The draft warning, what it means and the version a person agrees to (UX 4.9.3). */
async function DraftNotice() {
  const t = await getTranslations("Privacy");
  return (
    <>
      {/* A warning to read, not an event to announce: `role="note"` replaces the alert role. */}
      <Alert role="note" className="[--c:var(--warning)]">
        <TriangleAlertIcon aria-hidden="true" />
        <AlertTitle>{t("draft")}</AlertTitle>
      </Alert>
      <p>{t("testVersion")}</p>
      <p>{t("version", { version: CONSENT_VERSION })}</p>
    </>
  );
}

/** In-page links to the sections. Plain anchors: no JavaScript is needed. */
function OnThisPage({
  label,
  sections,
}: {
  readonly label: string;
  readonly sections: readonly NoticeSection[];
}) {
  return (
    <nav aria-label={label}>
      <ul className="flex flex-col gap-1">
        {sections.map((section) => (
          <li key={section.id}>
            <a
              href={`#${section.id}`}
              className="text-brand-ink inline-block py-1 underline underline-offset-4"
            >
              {section.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** "Create an account" and "Log in", for a visitor who is not signed in. */
async function SignedOutLinks() {
  const t = await getTranslations("Auth");
  const linkClass =
    "text-brand-ink inline-flex min-h-(--tap) items-center font-semibold underline underline-offset-4";
  return (
    <p className="flex flex-wrap gap-x-6">
      <Link href={REGISTER_PATH} className={linkClass}>
        {t("login.register.link")}
      </Link>
      <Link href={LOGIN_PATH} className={linkClass}>
        {t("register.login.link")}
      </Link>
    </p>
  );
}

/**
 * SCR-32, the privacy notice (NUT-119 AC-6): public, the same signed in or out apart from the two
 * links at the end. It reads no data of its own, sets no cookie and needs no JavaScript.
 */
export default async function PrivacyPage() {
  const t = await getTranslations("Privacy");
  const sections = await loadNoticeSections();
  const signedOut = (await getSessionUser()) === null;

  return (
    <div className="flex flex-col gap-6 text-sm leading-[1.6]">
      <PageHeading>{t("title")}</PageHeading>
      <DraftNotice />
      <OnThisPage label={t("onThisPage")} sections={sections} />
      {sections.map((section) => (
        <section key={section.id} className="flex flex-col gap-3">
          <h2 id={section.id} className="scroll-mt-4">
            {section.title}
          </h2>
          {section.body}
        </section>
      ))}
      {signedOut ? <SignedOutLinks /> : null}
    </div>
  );
}
