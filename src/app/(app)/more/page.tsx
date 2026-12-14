import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageContainer } from "@/components/app-shell/page-container";
import { PageHeading } from "@/components/app-shell/page-heading";
import { LogoutButton } from "@/components/auth/logout-button";
import { requireUser } from "@/server/auth/guards";

/** "More | Nutrelia": the template adds the app name (UX section 4.4). */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("More");
  return { title: t("documentTitle") };
}

/**
 * SCR-27 More (NUT-18 AC-7): the phone bottom bar's last tab. It lists Log out only; Friends,
 * Progress and Settings are added by the stories that build them (nothing disabled, nothing
 * placeholder). It renders at every width, with no redirect: a bookmark or a resized window never
 * bounces (UX section 4.4). The page guards itself because the layout does not run again on a
 * client-side navigation.
 */
export default async function MorePage() {
  await requireUser();
  const t = await getTranslations("More");

  return (
    <PageContainer>
      <PageHeading>{t("title")}</PageHeading>
      <ul className="flex flex-col gap-2">
        <li>
          <LogoutButton />
        </li>
      </ul>
    </PageContainer>
  );
}
