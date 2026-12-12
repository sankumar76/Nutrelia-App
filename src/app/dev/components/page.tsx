import { InfoIcon, TriangleAlertIcon } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/common/logo";
import { GalleryFeedback } from "@/components/dev/gallery-feedback";
import { GalleryForm } from "@/components/dev/gallery-form";
import { GallerySection } from "@/components/dev/gallery-section";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FieldDescription, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { getEnv, type APP_ENVS } from "@/server/config/env";

/**
 * Environments in which the gallery exists. Any other value answers 404 like an unknown URL. Typed
 * from `APP_ENVS` so a misspelt name fails the type check instead of hiding the page (QLT-06).
 */
const GALLERY_ENVS: ReadonlySet<(typeof APP_ENVS)[number]> = new Set(["local", "ci", "preview"]);

/**
 * Developer and look-and-feel review page: every base component in all its states (NUT-14, AC-9).
 * Built only from `components/ui` and `components/common`; not linked from any page.
 * The function is long because it is one static JSX tree with no logic: each card is a
 * `GallerySection`, and splitting the tree would only scatter the examples.
 */
export default async function ComponentGalleryPage() {
  if (!GALLERY_ENVS.has(getEnv().APP_ENV)) notFound();

  const t = await getTranslations("Gallery");
  const app = await getTranslations("App");

  // The skip link in the root layout jumps to `#main-content`; the gallery is outside the app
  // shell, so it carries that target and the focusable H1 itself (NUT-15 QLT-06).
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-7xl flex-col gap-8 p-4 focus:outline-none md:p-6"
    >
      <header className="flex flex-col gap-3">
        <Logo name={app("name")} />
        <h1 tabIndex={-1}>{t("title")}</h1>
        <p className="text-muted-foreground">{t("intro")}</p>
        <p className="text-muted-foreground text-xs">{t("disabledHint")}</p>
      </header>

      <section className="grid gap-4 md:grid-cols-2">
        <GallerySection title={t("typography.heading")} className="flex flex-col gap-2">
          <p className="text-h1 font-bold">{t("typography.h1")}</p>
          <p className="text-h2 font-semibold">{t("typography.h2")}</p>
          <p>{t("typography.body")}</p>
          <p className="text-small">{t("typography.small")}</p>
        </GallerySection>

        <GallerySection title={t("numbers.heading")} className="flex flex-col gap-2">
          <p className="text-muted-foreground text-xs">{t("numbers.hint")}</p>
          <p>
            <span className="text-muted-foreground block text-xs">{t("numbers.tabular")}</span>
            <span className="tabular block" data-testid="tabular-wide">
              {t("numbers.wide")}
            </span>
            <span className="tabular block" data-testid="tabular-narrow">
              {t("numbers.narrow")}
            </span>
          </p>
          <p>
            <span className="text-muted-foreground block text-xs">{t("numbers.proportional")}</span>
            <span className="block" data-testid="proportional-wide">
              {t("numbers.wide")}
            </span>
            <span className="block" data-testid="proportional-narrow">
              {t("numbers.narrow")}
            </span>
          </p>
        </GallerySection>
      </section>

      <GallerySection title={t("buttons.heading")}>
        <div className="flex flex-wrap gap-4">
          <Button>{t("buttons.default")}</Button>
          <Button variant="outline">{t("buttons.outline")}</Button>
          <Button variant="ghost">{t("buttons.ghost")}</Button>
          <Button variant="destructive">{t("buttons.destructive")}</Button>
        </div>
        <div className="flex flex-wrap gap-4">
          <Button disabled>
            {t("buttons.default")} ({t("buttons.disabledSuffix")})
          </Button>
          <Button variant="outline" disabled>
            {t("buttons.outline")} ({t("buttons.disabledSuffix")})
          </Button>
          <Button variant="ghost" disabled>
            {t("buttons.ghost")} ({t("buttons.disabledSuffix")})
          </Button>
          <Button variant="destructive" disabled>
            {t("buttons.destructive")} ({t("buttons.disabledSuffix")})
          </Button>
        </div>
      </GallerySection>

      <section className="grid gap-4 md:grid-cols-2">
        <GallerySection title={t("inputs.heading")}>
          <div className="flex flex-col gap-1">
            <Label htmlFor="gallery-default">{t("inputs.defaultLabel")}</Label>
            <Input id="gallery-default" aria-describedby="gallery-default-hint" />
            <FieldDescription id="gallery-default-hint">{t("inputs.defaultHint")}</FieldDescription>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="gallery-invalid">{t("inputs.invalidLabel")}</Label>
            <Input
              id="gallery-invalid"
              defaultValue={t("inputs.invalidValue")}
              aria-invalid="true"
              aria-describedby="gallery-invalid-error"
            />
            <FieldError id="gallery-invalid-error">{t("inputs.invalidMessage")}</FieldError>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="gallery-disabled">{t("inputs.disabledLabel")}</Label>
            <Input id="gallery-disabled" defaultValue={t("inputs.disabledValue")} disabled />
          </div>
        </GallerySection>

        <GallerySection title={t("checkbox.heading")}>
          <div className="flex items-center gap-3">
            <Checkbox id="gallery-unchecked" />
            <Label htmlFor="gallery-unchecked">{t("checkbox.unchecked")}</Label>
          </div>
          <div className="flex items-center gap-3">
            <Checkbox id="gallery-checked" defaultChecked />
            <Label htmlFor="gallery-checked">{t("checkbox.checked")}</Label>
          </div>
          <div className="flex items-center gap-3">
            <Checkbox id="gallery-disabled-checkbox" disabled />
            <Label htmlFor="gallery-disabled-checkbox">{t("checkbox.disabled")}</Label>
          </div>
        </GallerySection>
      </section>

      <GallerySection title={t("alerts.heading")}>
        <Alert>
          <InfoIcon aria-hidden="true" />
          <AlertTitle>{t("alerts.defaultTitle")}</AlertTitle>
          <AlertDescription>{t("alerts.defaultBody")}</AlertDescription>
        </Alert>
        <Alert variant="destructive">
          <TriangleAlertIcon aria-hidden="true" />
          <AlertTitle>{t("alerts.destructiveTitle")}</AlertTitle>
          <AlertDescription>{t("alerts.destructiveBody")}</AlertDescription>
        </Alert>
      </GallerySection>

      <section className="grid gap-4 md:grid-cols-2">
        <GallerySection title={t("form.heading")}>
          <GalleryForm
            labels={{
              nameLabel: t("form.nameLabel"),
              nameHint: t("form.nameHint"),
              nameInitial: t("form.nameInitial"),
              nameTooShort: t("form.nameTooShort"),
              emailLabel: t("form.emailLabel"),
              emailHint: t("form.emailHint"),
              emailInitial: t("form.emailInitial"),
              emailInvalid: t("form.emailInvalid"),
              submit: t("form.submit"),
              saved: t("form.saved"),
            }}
          />
        </GallerySection>

        <div className="flex flex-col gap-4">
          <GallerySection title={t("skeleton.heading")}>
            <div
              className="flex flex-col gap-3"
              role="status"
              aria-busy="true"
              aria-label={t("skeleton.label")}
            >
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-6 w-1/2" />
            </div>
          </GallerySection>

          <GallerySection title={t("feedback.heading")}>
            <GalleryFeedback
              labels={{
                toastButton: t("feedback.toastButton"),
                toastMessage: t("feedback.toastMessage"),
                toastAction: t("feedback.toastAction"),
                tooltipButton: t("feedback.tooltipButton"),
                tooltipBody: t("feedback.tooltipBody"),
              }}
            />
          </GallerySection>
        </div>
      </section>
      {/* The one Toaster, here and not in the root layout (PRF-02, C31); outside the cards so no
          ancestor with overflow can clip a toast ring. */}
      <Toaster />
    </main>
  );
}
