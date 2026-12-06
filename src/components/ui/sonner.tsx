"use client";

import { useTheme } from "next-themes";
// Import order matters: begin.ts / end.ts bracket the evaluation of the `sonner` module so its
// import-time <style> carries the CSP nonce (see common/style-nonce/bridge.ts). Every other module
// must import `toast` from here, never from "sonner".
import "@/components/common/style-nonce/begin";
import { Toaster as Sonner, toast, type ToasterProps } from "sonner";
import "@/components/common/style-nonce/end";
import {
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  OctagonXIcon,
  Loader2Icon,
} from "lucide-react";

/** How long a toast stays: 5 s (UX section 7, A-07). Sonner's own default is 4 s. */
export const TOAST_DURATION_MS = 5000;

// Local edits (NUT-14): narrow the theme name instead of casting it (strict tsconfig); the toast
// duration is TOAST_DURATION_MS; no inline style attribute and no unused `cn-toast` hook class.
// The inverted look and the focus ring are set in globals.css (toast block), so the nonce-only CSP
// stays strict.
const Toaster = ({ ...props }: ToasterProps) => {
  const { theme } = useTheme();
  const toasterTheme = theme === "light" || theme === "dark" ? theme : "system";

  return (
    <Sonner
      theme={toasterTheme}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      duration={TOAST_DURATION_MS}
      {...props}
    />
  );
};

export { Toaster, toast };
