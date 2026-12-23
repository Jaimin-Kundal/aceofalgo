"use client";

import { btnClass } from "@/components/ui";

/** A plain link: it leaves the site, so the router must not prefetch it. */
export function GoogleButton({ next }: { next: string }) {
  return (
    <a href={`/api/auth/google?next=${encodeURIComponent(next)}${next === "/admin" ? "&organiser=1" : ""}`} className={btnClass("primary", "lg")}>
      Sign in with Google
    </a>
  );
}
