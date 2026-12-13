import { InfoIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { getEnv } from "@/server/config/env";

/**
 * The slim "Test version" banner shown only when `APP_ENV=preview` (NUT-15 AC-8, NFR-20, UX
 * section 4.3). It sits in the page flow above the shell, cannot be dismissed, is static (so it is
 * a labelled region, not a live region) and shows no environment name, version or host. The value
 * is read on the server at run time, so one build serves it or not by environment.
 */
export async function PreviewBanner() {
  if (getEnv().APP_ENV !== "preview") return null;

  const t = await getTranslations("Shell.testVersion");

  return (
    <section
      aria-label={t("title")}
      className="bg-surface-2 text-foreground border-border flex items-start gap-2 border-b px-4 py-2 text-sm md:px-6"
    >
      <InfoIcon aria-hidden="true" className="text-warning size-5 shrink-0" />
      <p>
        <span className="font-semibold">{t("title")}</span> {t("body")}
      </p>
    </section>
  );
}
