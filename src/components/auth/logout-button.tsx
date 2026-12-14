import type { VariantProps } from "class-variance-authority";
import { LogOutIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { logoutAction } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import type { buttonVariants } from "@/components/ui/button";

/**
 * Log out (AUTH-11, AC-6, AC-7): a plain form whose `action` is the Server Action, so it is a POST,
 * works without JavaScript, and can never be triggered by a link, a prefetch or a hover. It is a
 * Server Component: it adds no client JavaScript to the pages that show it (PRF-02). No confirmation
 * dialog and no toast (UX section 4.4).
 */
export async function LogoutButton({
  variant = "outline",
  className,
}: {
  readonly variant?: VariantProps<typeof buttonVariants>["variant"];
  readonly className?: string;
}) {
  const t = await getTranslations("Shell");

  return (
    <form action={logoutAction}>
      <Button type="submit" variant={variant} {...(className === undefined ? {} : { className })}>
        <LogOutIcon aria-hidden="true" />
        {t("logOut")}
      </Button>
    </form>
  );
}
