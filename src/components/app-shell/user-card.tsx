import { getTranslations } from "next-intl/server";
import { Separator } from "@/components/ui/separator";
import { getInitials } from "@/lib/text/initials";

/**
 * The user card pinned to the bottom of the side menu (UX section 4.2): an initials circle, the name
 * and a muted "Signed in". Settings and Log out are added by later stories. While the menu is the
 * rail only the circle shows; the text stays available to screen readers, once. The circle is a
 * plain element, not the Radix Avatar: there is no picture to load, and Radix Avatar adds about
 * 1.6 KB of JavaScript to every page that shows the menu (PRF-02, 200 KB budget).
 */
export async function UserCard({ name }: { readonly name: string }) {
  const t = await getTranslations("Shell");

  return (
    <>
      <Separator className="bg-sidebar-border" />
      <div className="nav-rail:justify-center nav-rail:px-0 flex min-w-0 items-center gap-3 px-2 pt-2">
        <span
          aria-hidden="true"
          data-slot="user-initials"
          className="bg-sidebar-accent text-sidebar-accent-foreground text-body flex size-10 shrink-0 items-center justify-center rounded-full font-semibold"
        >
          {getInitials(name)}
        </span>
        <span className="nav-rail:sr-only flex min-w-0 flex-col">
          <span className="text-sidebar-foreground truncate font-semibold">{name}</span>
          <span className="text-small text-(--nav-muted)">{t("signedIn")}</span>
        </span>
      </div>
    </>
  );
}
