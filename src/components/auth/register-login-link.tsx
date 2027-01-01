"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { LOGIN_PATH } from "@/lib/safe-next";
import { keepFocusOnPress } from "./keep-focus-on-press";

/**
 * The "Log in" link under the register form and the new-link form. DEF-021: a held press on it used
 * to blur the field above first; its message appeared, the link moved down and the release landed
 * beside it, so the first click was lost. Keeping focus on press means nothing moves; the click still
 * opens /login.
 */
export function RegisterLoginLink({ children }: { readonly children: ReactNode }) {
  return (
    <Link
      href={LOGIN_PATH}
      onMouseDown={keepFocusOnPress}
      className="text-brand-ink inline-flex min-h-(--tap) items-center font-semibold underline underline-offset-4"
    >
      {children}
    </Link>
  );
}
