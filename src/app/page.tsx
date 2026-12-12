import { getTranslations } from "next-intl/server";

/** Placeholder home page; STORY-01.05 replaces it. */
export default async function HomePage() {
  const t = await getTranslations("Home");

  return (
    <main className="min-w-0 break-words">
      <h1>{t("title")}</h1>
      <p>{t("intro")}</p>
    </main>
  );
}
