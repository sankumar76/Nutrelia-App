import { CompassIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { MessagePage } from "./message-page";

/** Title of every not-found page: "Page not found | Nutrelia" (UX section 4.3). */
export async function getNotFoundMetadata(): Promise<Metadata> {
  const t = await getTranslations("NotFound");
  return { title: t("documentTitle") };
}

/**
 * The not-found page (UX section 6, SCR-24). The same content serves an unknown URL and a bad date
 * under `/diary/[date]`, so nothing reveals what exists. It never repeats the address.
 */
export async function NotFoundContent() {
  const t = await getTranslations("NotFound");

  return (
    <MessagePage icon={<CompassIcon />} title={t("title")} body={t("body")}>
      <Button asChild>
        <Link href="/diary">{t("action")}</Link>
      </Button>
    </MessagePage>
  );
}
