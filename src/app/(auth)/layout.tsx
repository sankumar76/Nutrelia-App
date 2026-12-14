import type { ReactNode } from "react";

/**
 * The frame of the sign-up and log-in pages: the one `main` (the skip link's target), a single
 * column of at most 400 px, centred. There is no side menu, bottom bar or tooltip provider here:
 * a guest has no navigation to offer, and every client component in this group ships on `/register`
 * and `/login` alone (PRF-02).
 */
export default function AuthLayout({ children }: { readonly children: ReactNode }) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-[400px] flex-1 flex-col gap-6 p-4 focus:outline-none md:p-6 md:pt-12"
    >
      {children}
      {/* QA CI probe M1 (NUT-16, never merged): a 2000 px wide block, to prove the e2e job turns red. */}
      <div aria-hidden="true" className="h-1 w-[2000px] shrink-0" />
    </main>
  );
}
