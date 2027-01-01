import { NotebookPenIcon } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { NotFoundContent, getNotFoundMetadata } from "@/components/app-shell/not-found-content";
import { PageContainer } from "@/components/app-shell/page-container";
import { PageHeading } from "@/components/app-shell/page-heading";
import { loadBannerLabels } from "@/components/auth/load-verification-labels";
import { UnverifiedBanner } from "@/components/auth/unverified-banner";
import { formatDiaryDate, isValidDateParam } from "@/lib/dates";
import { requireUser } from "@/server/auth/guards";
import { isTestMailboxActive } from "@/server/services/mail-delivery";

interface DiaryPageProps {
  readonly params: Promise<{ date: string }>;
}

/** "Diary: 18 Nov 2026 | Nutrelia". A bad date gets the not-found title and never its own text. */
export async function generateMetadata({ params }: DiaryPageProps): Promise<Metadata> {
  const { date } = await params;
  if (!isValidDateParam(date)) return getNotFoundMetadata();
  const t = await getTranslations("Diary");
  return { title: t("title", { date: formatDiaryDate(date) }) };
}

/**
 * The empty Diary for one day (NUT-15 AC-4, AC-5). The meal cards arrive with LOG-01 (Sprint 2), so
 * the page has a heading, one sentence and no controls. A date that is not a real calendar date
 * shows the not-found content inside the shell, never an error. It is returned, not thrown with
 * `notFound()`, so that it is in the server HTML (DEF-011); the 404 status is set by the proxy
 * (`closed-pages.ts`). The page guards itself because the layout does not run again on a client-side
 * navigation.
 *
 * An unverified person sees the confirm-your-email banner under the heading (EAC-1, NUT-117 AC-10).
 * There is no Add food control yet; the story that adds one blocks it here (ux-spec 4.9.1, C75).
 */
export default async function DiaryDayPage({ params }: DiaryPageProps) {
  // First, so a guest gets the login redirect for any date, valid or not (NUT-17 AC-8).
  await requireUser();
  const { date } = await params;
  if (!isValidDateParam(date)) return <NotFoundContent />;

  // The session is read once per request (the guard is cached), so asking again costs nothing.
  const user = await requireUser();
  const t = await getTranslations("Diary");

  return (
    <PageContainer>
      <PageHeading>{formatDiaryDate(date)}</PageHeading>
      {user.emailVerified ? null : (
        <UnverifiedBanner
          email={user.email}
          labels={await loadBannerLabels(user.email)}
          showMailboxNote={isTestMailboxActive()}
        />
      )}
      <div className="text-muted-foreground flex items-center gap-3">
        <NotebookPenIcon aria-hidden="true" className="size-5 shrink-0" />
        <p>{t("empty")}</p>
      </div>
    </PageContainer>
  );
}
