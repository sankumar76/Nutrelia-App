import { getTranslations } from "next-intl/server";
import type {
  CheckEmailLabels,
  MailboxNoteLabels,
  ResendLabels,
  SendNewLinkLabels,
  UnverifiedBannerLabels,
  VerifyEmailLabels,
} from "./verification-labels";

// Server side of the verification screens: the strings of `en.json`, by key, so a label added to the
// types without a text fails to compile. A template keeps its `{...}` for the browser.

/** The full document title of a screen that changes in place, so the browser can set it. */
async function documentTitle(page: string): Promise<string> {
  const app = await getTranslations("App");
  return app("titleTemplate").replace("%s", () => page);
}

async function loadResendLabels(sent: string): Promise<ResendLabels> {
  const t = await getTranslations("Auth.verification.resend");
  const errors = await getTranslations("Auth.verification.errors");
  return {
    button: t("button"),
    sending: t("sending"),
    cooldownMany: t("cooldownMany", { seconds: "{seconds}" }),
    cooldownOne: t("cooldownOne"),
    sent,
    ready: t("ready"),
    rateLimited: errors("rateLimited"),
    internal: errors("internal"),
  };
}

async function loadMailboxLabels(): Promise<MailboxNoteLabels> {
  const t = await getTranslations("Auth.verification.mailbox");
  return { before: t("before"), link: t("link"), after: t("after") };
}

export async function loadCheckEmailLabels(): Promise<CheckEmailLabels> {
  const t = await getTranslations("Auth.verification.checkEmail");
  const resend = await getTranslations("Auth.verification.resend");
  return {
    documentTitle: await documentTitle(t("documentTitle")),
    title: t("title"),
    sent: t("sent", { email: "{email}" }),
    next: t("next"),
    resend: await loadResendLabels(resend("sent")),
    mailbox: await loadMailboxLabels(),
  };
}

async function loadSendNewLabels(): Promise<SendNewLinkLabels> {
  const t = await getTranslations("Auth.verification.sendNew");
  const errors = await getTranslations("Auth.verification.errors");
  const register = await getTranslations("Auth.register.errors");
  const auth = await getTranslations("Auth");
  return {
    documentTitle: await documentTitle(t("documentTitle")),
    title: t("title"),
    intro: t("intro"),
    toOwn: t("toOwn", { email: "{email}" }),
    allRequired: auth("allFieldsRequired"),
    email: t("email"),
    emailInvalid: register("emailInvalid"),
    submit: t("submit"),
    submitting: t("submitting"),
    loginPrompt: t("loginPrompt"),
    loginLink: t("loginLink"),
    rateLimited: errors("rateLimited"),
    internal: errors("internal"),
  };
}

/** `signedIn` picks the action of the confirmed page: the Diary or the log-in page (AC-3). */
export async function loadVerifyEmailLabels(signedIn: boolean): Promise<VerifyEmailLabels> {
  const confirmed = await getTranslations("Auth.verification.confirmed");
  const expired = await getTranslations("Auth.verification.expired");
  const failed = await getTranslations("Auth.verification.failed");
  const checking = await getTranslations("Auth.verification.checking");
  const errors = await getTranslations("Auth.verification.errors");
  return {
    checking: checking("title"),
    confirmed: {
      documentTitle: await documentTitle(confirmed("documentTitle")),
      title: confirmed("title"),
      body: confirmed("body"),
      action: signedIn ? confirmed("toDiary") : confirmed("toLogin"),
    },
    expired: {
      documentTitle: await documentTitle(expired("documentTitle")),
      title: expired("title"),
      body: expired("body"),
      action: expired("action"),
    },
    failed: {
      documentTitle: await documentTitle(failed("title")),
      title: failed("title"),
      body: errors("internal"),
      action: failed("retry"),
    },
    sendNew: await loadSendNewLabels(),
    checkEmail: await loadCheckEmailLabels(),
  };
}

export async function loadBannerLabels(email: string): Promise<UnverifiedBannerLabels> {
  const t = await getTranslations("Auth.verification.banner");
  const resend = await getTranslations("Auth.verification.resend");
  return {
    title: t("title"),
    body: t("body", { email: "{email}" }),
    resend: await loadResendLabels(resend("sentToOwn", { email })),
    mailbox: await loadMailboxLabels(),
  };
}
