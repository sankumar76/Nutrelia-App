import { getTranslations } from "next-intl/server";

/** Minimal 404 page; the designed error and not-found pages come with the app shell story. */
export default async function NotFound() {
  const t = await getTranslations("NotFound");

  return (
    <main>
      <h1>{t("title")}</h1>
      <p>{t("body")}</p>
    </main>
  );
}
