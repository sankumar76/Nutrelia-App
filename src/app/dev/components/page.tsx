import { InfoIcon, TriangleAlertIcon } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/common/logo";
import { GalleryFeedback } from "@/components/dev/gallery-feedback";
import { GalleryForm } from "@/components/dev/gallery-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { FieldDescription, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { getEnv } from "@/server/config/env";

/** Environments in which the gallery exists. Any other value answers 404 like an unknown URL. */
const GALLERY_ENVS: readonly string[] = ["local", "ci", "preview"];

/**
 * Developer and look-and-feel review page: every base component in all its states (NUT-14, AC-9).
 * Built only from `components/ui` and `components/common`; not linked from any page.
 */
export default async function ComponentGalleryPage() {
  if (!GALLERY_ENVS.includes(getEnv().APP_ENV)) notFound();

  const t = await getTranslations("Gallery");
  const app = await getTranslations("App");

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-8 p-4 md:p-6">
      <header className="flex flex-col gap-3">
        <Logo name={app("name")} />
        <h1>{t("title")}</h1>
        <p className="text-muted-foreground">{t("intro")}</p>
        <p className="text-muted-foreground text-xs">{t("disabledHint")}</p>
      </header>

      <section className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{t("typography.heading")}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <p className="text-h1 font-bold">{t("typography.h1")}</p>
            <p className="text-h2 font-semibold">{t("typography.h2")}</p>
            <p>{t("typography.body")}</p>
            <p className="text-small">{t("typography.small")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{t("numbers.heading")}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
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
              <span className="text-muted-foreground block text-xs">
                {t("numbers.proportional")}
              </span>
              <span className="block" data-testid="proportional-wide">
                {t("numbers.wide")}
              </span>
              <span className="block" data-testid="proportional-narrow">
                {t("numbers.narrow")}
              </span>
            </p>
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t("buttons.heading")}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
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
        </CardContent>
      </Card>

      <section className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{t("inputs.heading")}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <Label htmlFor="gallery-default">{t("inputs.defaultLabel")}</Label>
              <Input id="gallery-default" aria-describedby="gallery-default-hint" />
              <FieldDescription id="gallery-default-hint">
                {t("inputs.defaultHint")}
              </FieldDescription>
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{t("checkbox.heading")}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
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
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t("alerts.heading")}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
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
        </CardContent>
      </Card>

      <section className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>{t("form.heading")}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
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
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>{t("skeleton.heading")}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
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
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>
                <h2>{t("feedback.heading")}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <GalleryFeedback
                labels={{
                  toastButton: t("feedback.toastButton"),
                  toastMessage: t("feedback.toastMessage"),
                  toastAction: t("feedback.toastAction"),
                  tooltipButton: t("feedback.tooltipButton"),
                  tooltipBody: t("feedback.tooltipBody"),
                }}
              />
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
}
