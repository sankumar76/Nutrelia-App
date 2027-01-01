"use client";

import Link from "next/link";
import type { Control } from "react-hook-form";
import type { RegisterFormValues } from "@/lib/contracts/auth";
import { PRIVACY_PATH } from "@/lib/safe-next";
import { AuthCheckboxField } from "./auth-checkbox-field";
import { keepFocusOnPress } from "./keep-focus-on-press";
import type { RegisterFormLabels } from "./register-labels";

interface PrivacyConsentFieldProps {
  readonly control: Control<RegisterFormValues>;
  readonly id: string;
  readonly labels: RegisterFormLabels["consent"];
  readonly announceError: boolean;
  readonly busy: boolean;
  /** Called before the privacy notice opens, so the form can keep what was typed. */
  readonly onLeaveForNotice: () => void;
}

/**
 * The privacy consent of sign-up (NUT-119 AC-3, NFR-14). The link to the notice sits in the
 * description, not in the label, so the box's name stays the label and the link is its own Tab stop.
 * It opens in the same tab.
 */
export function PrivacyConsentField({
  control,
  id,
  labels,
  announceError,
  busy,
  onLeaveForNotice,
}: PrivacyConsentFieldProps) {
  return (
    <AuthCheckboxField
      control={control}
      name="privacyConsent"
      id={id}
      label={labels.label}
      announceError={announceError}
      busy={busy}
      description={
        <>
          {labels.descriptionBefore}{" "}
          <Link
            href={PRIVACY_PATH}
            onMouseDown={keepFocusOnPress}
            onClick={onLeaveForNotice}
            // Vertical padding on an inline link makes a 24 px target without moving the text.
            className="text-brand-ink py-1.5 font-semibold underline underline-offset-4"
          >
            {labels.link}
          </Link>{" "}
          {labels.descriptionAfter}
        </>
      }
    />
  );
}
