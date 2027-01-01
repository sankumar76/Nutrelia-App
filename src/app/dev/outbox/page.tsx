import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { getNotFoundMetadata } from "@/components/app-shell/not-found-content";
import { OutboxTable } from "@/components/dev/outbox-table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { getEnv } from "@/server/config/env";
import { isMailboxOpen } from "@/server/email";
import { listOutboxMessages } from "@/server/services/outbox";

// This route exists only for EMAIL_TRANSPORT=outbox and APP_ENV=preview (architecture section 10).
// Anywhere else it answers 404 like an unknown URL, decided per request from the validated
// environment and before any database access. Its gate differs from `/dev/components` on purpose.
// `src/proxy.ts` rewrites a closed request to the unknown path first (NUT-153 AC-9, DEF-016); the
// gate below is the second layer.
async function isOpen(): Promise<boolean> {
  // Opt into per-request rendering: the answer depends on the environment, not on the build.
  await connection();
  return isMailboxOpen(getEnv());
}

export async function generateMetadata(): Promise<Metadata> {
  // A closed mailbox must not leak its title: it gets the same title as any unknown URL. The 404
  // itself comes from the page, so metadata does not throw a second `notFound()`.
  if (!(await isOpen())) return getNotFoundMetadata();
  const t = await getTranslations("Outbox");
  return { title: t("title"), robots: { index: false, follow: false } };
}

/**
 * Developer test mailbox: the newest messages the app "sent" through the outbox transport
 * (NUT-13, AC-4). One default state and an empty state, no loading state (Server Component).
 */
export default async function OutboxPage() {
  if (!(await isOpen())) notFound();

  const [t, rows] = await Promise.all([getTranslations("Outbox"), listOutboxMessages()]);

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-4 md:p-6">
      <header className="flex flex-col gap-2">
        <h1>{t("title")}</h1>
        <p className="text-muted-foreground">{t("intro")}</p>
      </header>

      {rows.length === 0 ? (
        <Card>
          <CardContent>
            <p>{t("empty")}</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Alert role="note">
            <AlertDescription>{t("limitNote")}</AlertDescription>
          </Alert>
          <Card>
            <CardContent>
              <OutboxTable
                rows={rows}
                labels={{
                  caption: t("caption"),
                  to: t("columns.to"),
                  subject: t("columns.subject"),
                  received: t("columns.received"),
                  utc: t("columns.utc"),
                  message: t("columns.message"),
                }}
              />
            </CardContent>
          </Card>
        </>
      )}
    </main>
  );
}
