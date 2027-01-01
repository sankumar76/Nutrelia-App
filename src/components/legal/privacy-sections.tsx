import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { SIDEBAR_COOKIE_NAME } from "@/lib/sidebar-state";
import { LabelledList } from "./labelled-list";

// The sections of the privacy notice (SCR-32, UX 4.9.3). The lists (data, processors, region,
// retention, cookies) are taken from the architecture, never invented. The prose comes from the
// `Legal` message group and is not approved: PLACEHOLDER-LEGAL (PRD 12.1, G8 condition).

/** One entry of the notice: its anchor, its H2 and what is under it. */
export interface NoticeSection {
  readonly id: string;
  readonly title: string;
  readonly body: ReactNode;
}

/** A plain list of one sentence per line. */
function PlainList({ items }: { readonly items: readonly string[] }) {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

async function Processors() {
  const t = await getTranslations("Privacy");
  const legal = await getTranslations("Legal.privacy"); // PLACEHOLDER-LEGAL
  const processors = [
    { id: "vercel", location: t("processors.vercel.location") },
    { id: "neon", location: t("processors.neon.location") },
    { id: "resend", location: legal("resendLocation") },
    { id: "sentry", location: legal("sentryLocation") },
    { id: "github", location: legal("githubLocation") },
  ] as const;

  return (
    <ul className="flex flex-col gap-4">
      {processors.map(({ id, location }) => (
        <li key={id}>
          <p className="font-semibold">{t(`processors.${id}.name`)}</p>
          <LabelledList
            items={[
              { label: t("processorLabels.purpose"), value: t(`processors.${id}.purpose`) },
              { label: t("processorLabels.location"), value: location },
            ]}
          />
        </li>
      ))}
    </ul>
  );
}

/** The cookie inventory of architecture section 8: name, purpose and lifetime, first-party only. */
async function Cookies() {
  const t = await getTranslations("Privacy.cookies");
  const cookies = [
    { name: t("session.name"), purpose: t("session.purpose"), lifetime: t("session.lifetime") },
    {
      name: SIDEBAR_COOKIE_NAME,
      purpose: t("sidebar.purpose"),
      lifetime: t("sidebar.lifetime"),
    },
  ];

  return (
    <>
      <p>{t("intro")}</p>
      <ul className="flex flex-col gap-4">
        {cookies.map((cookie) => (
          <li key={cookie.name}>
            <LabelledList
              items={[
                { label: t("nameLabel"), value: cookie.name },
                { label: t("purposeLabel"), value: cookie.purpose },
                { label: t("lifetimeLabel"), value: cookie.lifetime },
              ]}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * The nine sections in the order of UX 4.9.3. Over 40 lines by design: it is a data mapping with no
 * branches.
 */
export async function loadNoticeSections(): Promise<readonly NoticeSection[]> {
  const t = await getTranslations("Privacy");
  const legal = await getTranslations("Legal.privacy"); // PLACEHOLDER-LEGAL
  const data = [t("data.account"), t("data.profile"), t("data.diary"), t("data.technical")];
  const retention = [
    t("retention.account"),
    t("retention.backups"),
    t("retention.sessions"),
    t("retention.attempts"),
    t("retention.diary"),
  ];
  const choices = [t("choices.delete"), t("choices.export"), t("choices.sharing")];
  const section = (id: string, title: string, body: ReactNode): NoticeSection => ({
    id,
    title,
    body,
  });

  return [
    section("covers", t("sections.covers"), <p>{legal("covers")}</p>),
    section("data", t("sections.data"), <PlainList items={data} />),
    section("why", t("sections.why"), <p>{legal("why")}</p>),
    section("processors", t("sections.processors"), <Processors />),
    section("storage", t("sections.storage"), <p>{t("storage")}</p>),
    section("retention", t("sections.retention"), <PlainList items={retention} />),
    section("cookies", t("sections.cookies"), <Cookies />),
    section("choices", t("sections.choices"), <PlainList items={choices} />),
    section("contact", t("sections.contact"), <p>{legal("contact")}</p>),
  ];
}
