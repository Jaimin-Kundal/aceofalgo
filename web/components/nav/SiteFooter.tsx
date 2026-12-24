import Link from "next/link";
import { event } from "@/config/event";
import { Logo } from "./Logo";
import { ThemeSwitch } from "./ThemeSwitch";
import s from "./footer.module.css";

type FooterLink = { label: string; href: string; external?: boolean };

export function SiteFooter() {
  const groups: { title: string; links: FooterLink[] }[] = [
    ...event.footerGroups.map((g) => ({ title: g.title, links: [...g.links] })),
    {
      title: "More",
      links: [
        event.starterKitUrl && { label: "Starter kit", href: event.starterKitUrl, external: true },
        event.communityUrl && { label: "Community group", href: event.communityUrl, external: true },
        event.contactEmail && { label: "Contact", href: `mailto:${event.contactEmail}`, external: true },
        { label: "Status", href: "/status" },
        { label: "Privacy", href: "/privacy" },
        { label: "Settings", href: "/settings" },
      ].filter(Boolean) as FooterLink[],
    },
  ];

  return (
    <footer className={s.footer}>
      <div className={`wrap ${s.grid}`}>
        <div className={s.brand}>
          <Logo />
          <p>{event.tagline}</p>
        </div>
        <nav aria-label="Footer" className={s.groups}>
          {groups.map((g) => (
            <div key={g.title}>
              <h2>{g.title}</h2>
              <ul>
                {g.links.map((l) => (
                  <li key={l.href}>
                    {l.external ? (
                      <a href={l.href} target="_blank" rel="noreferrer">
                        {l.label}
                      </a>
                    ) : (
                      <Link href={l.href}>{l.label}</Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className={s.base}>
          <p>
            {event.name} {event.edition} · {event.institute}
          </p>
          <ThemeSwitch />
        </div>
      </div>
    </footer>
  );
}
