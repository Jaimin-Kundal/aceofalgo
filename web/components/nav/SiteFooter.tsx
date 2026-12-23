import Link from "next/link";
import { event } from "@/config/event";
import { Logo } from "./Logo";
import s from "./footer.module.css";

export function SiteFooter() {
  const extra = [
    event.starterKitUrl && { label: "Starter kit", href: event.starterKitUrl },
    event.communityUrl && { label: "Community group", href: event.communityUrl },
    event.contactEmail && { label: "Contact", href: `mailto:${event.contactEmail}` },
  ].filter(Boolean) as { label: string; href: string }[];

  return (
    <footer className={s.footer}>
      <div className={`wrap ${s.grid}`}>
        <div className={s.brand}>
          <Logo />
          <p>
            {event.name} {event.edition} · {event.institute}
          </p>
          <p className={s.free}>No money, ever. Entry is free and chips are points only.</p>
        </div>
        <nav aria-label="Footer" className={s.links}>
          <ul>
            {event.footerLinks.map((l) => (
              <li key={l.href}>
                <Link href={l.href}>{l.label}</Link>
              </li>
            ))}
            <li>
              <Link href="/start">Get started</Link>
            </li>
            <li>
              <Link href="/rules">Rules</Link>
            </li>
            <li>
              <Link href="/learn/glossary">Glossary</Link>
            </li>
            <li>
              <Link href="/status">Status</Link>
            </li>
            <li>
              <Link href="/privacy">Privacy</Link>
            </li>
            {extra.map((l) => (
              <li key={l.href}>
                <a href={l.href} target="_blank" rel="noreferrer">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <p className={s.log} aria-hidden="true">
          Seat 6 shows A♠ K♠ · Seat 6 wins the pot · new hand in 3…
        </p>
      </div>
    </footer>
  );
}
