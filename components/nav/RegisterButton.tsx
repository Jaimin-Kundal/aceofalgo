"use client";

import { event } from "@/config/event";
import { LinkButton } from "@/components/ui";

/**
 * Opens the registration link from config/event.ts. With no link set, it
 * goes to the closing section of the landing page, which says registration
 * opens soon.
 */
export function RegisterButton({ size = "md", onClick, label = "Register" }: { size?: "sm" | "md" | "lg"; onClick?: () => void; label?: string }) {
  if (event.registrationUrl) {
    return (
      <LinkButton href={event.registrationUrl} variant="primary" size={size} external onClick={onClick}>
        {label}
      </LinkButton>
    );
  }
  return (
    <LinkButton href="/#register" variant="primary" size={size} onClick={onClick}>
      {label}
    </LinkButton>
  );
}
