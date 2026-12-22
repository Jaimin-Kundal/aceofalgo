"use client";

import { LinkButton } from "@/components/ui";
import { useMe } from "./useMe";

/** Sign-up, or the player's own page once they are signed in. */
export function RegisterButton({ size = "md", onClick }: { size?: "sm" | "md" | "lg"; onClick?: () => void }) {
  const me = useMe();
  return (
    <LinkButton href={me ? "/me" : "/sign-in"} variant="primary" size={size} onClick={onClick}>
      {me ? "Your bot" : "Register"}
    </LinkButton>
  );
}
