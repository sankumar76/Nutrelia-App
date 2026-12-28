import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { loadVerifyEmailLabels } from "@/components/auth/load-verification-labels";
import { VerifyEmailScreen } from "@/components/auth/verify-email-screen";
import { getSessionUser } from "@/server/auth/guards";
import { isTestMailboxActive } from "@/server/services/mail-delivery";

/** "Send a new link | Nutrelia" until the browser knows which state it is (the template adds the name). */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth.verification.sendNew");
  return { title: t("documentTitle") };
}

/**
 * The landing page of a verification link (AUTH-03, NUT-117). The token is in the URL fragment, which
 * the server never sees, so the whole state is decided in the browser. Open to everyone: it reveals
 * nothing about any account, and confirming an address signs nobody in.
 */
export default async function VerifyEmailPage() {
  const user = await getSessionUser();
  const signedIn = user !== null;
  return (
    <VerifyEmailScreen
      labels={await loadVerifyEmailLabels(signedIn)}
      signedIn={signedIn}
      // Their own address, on their own page: a new link for them goes there (AC-6).
      sessionEmail={user !== null && !user.emailVerified ? user.email : undefined}
      showMailboxNote={isTestMailboxActive()}
    />
  );
}
