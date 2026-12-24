import type { ReactNode } from "react";
import { Avatar } from "@/components/avatar/Avatar";

type Props = { tone?: "lilac" | "sun" | "sky"; /** The house bot that leans in; leave out where the page has its own mascot. */ bot?: string; className?: string; children: ReactNode };

/** The coloured top of a page, with one of the house bots. */
export function PageBand({ tone = "lilac", bot, className = "", children }: Props) {
  return (
    <header className={`pop band ${className}`} data-tone={tone}>
      {children}
      {bot ? <Avatar seed={bot} size={230} bare className="band-bot" /> : null}
    </header>
  );
}
