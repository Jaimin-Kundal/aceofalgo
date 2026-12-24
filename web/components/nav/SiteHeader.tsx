"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons/Icon";
import { Logo } from "./Logo";
import { Avatar } from "@/components/avatar/Avatar";
import { RegisterButton } from "./RegisterButton";
import { refreshMe, useMe } from "./useMe";
import { event } from "@/config/event";
import s from "./nav.module.css";

/** Main navigation. */
export const NAV_ITEMS = [
  { href: "/start", label: "Get started", icon: "bolt" },
  { href: "/arena", label: "Arena", icon: "table" },
  { href: "/learn", label: "Learn", icon: "book" },
  { href: "/leaderboard", label: "Leaderboard", icon: "ladder" },
  { href: "/history", label: "History", icon: "history" },
];
const SETTINGS = { href: "/settings", label: "Settings", icon: "sliders" };

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  const me = useMe();

  useEffect(() => setOpen(false), [pathname]);
  // Signing in or out moves between pages without a reload: ask again after it.
  const account = ["/start", "/me", "/admin", "/sign-in"].includes(pathname) ? pathname : null;
  useEffect(() => {
    if (account) refreshMe();
  }, [account]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    menuRef.current?.querySelector<HTMLElement>("a")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/") || (href === "/leaderboard" && pathname.startsWith("/bots/"));

  return (
    <header className={s.header} data-scrolled={scrolled || undefined}>
      <div className={`wrap ${s.bar}`}>
        <Link href="/" className={s.home} aria-label={`${event.name} home`}>
          <Logo />
        </Link>
        <nav aria-label="Main" className={s.desktopNav}>
          <ul>
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={s.link} aria-current={isActive(item.href) ? "page" : undefined}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className={s.actions}>
          {me?.admin ? (
            <Link href="/admin" className={`${s.link} ${s.adminLink}`} aria-current={pathname === "/admin" ? "page" : undefined}>
              Admin
            </Link>
          ) : null}
          <Link href={SETTINGS.href} className={s.settings} aria-label={SETTINGS.label} title={SETTINGS.label} aria-current={isActive(SETTINGS.href) ? "page" : undefined}>
            <Icon name={SETTINGS.icon} size={20} />
          </Link>
          {me?.avatar ? (
            <Link href="/me" className={s.me} aria-label={`${me.botName}, your bot${me.unread ? `, ${me.unread} new ${me.unread === 1 ? "message" : "messages"}` : ""}`} aria-current={pathname === "/me" ? "page" : undefined}>
              <Avatar config={me.avatar} seed="me" size={40} />
              {me.unread ? <span className={s.unread} aria-hidden="true">{Math.min(me.unread, 9)}</span> : null}
            </Link>
          ) : (
            <span className={s.registerDesktop}>
              <RegisterButton size="sm" />
            </span>
          )}
          <button
            ref={toggleRef}
            type="button"
            className={s.menuToggle}
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((o) => !o)}
          >
            <Icon name={open ? "close" : "menu"} size={22} />
          </button>
        </div>
      </div>
      <div id="site-menu" ref={menuRef} className={s.sheet} data-open={open || undefined} hidden={!open}>
        <nav aria-label="Main" className="wrap">
          <ul className={s.sheetList}>
            {[...NAV_ITEMS, SETTINGS].map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={s.sheetLink} aria-current={isActive(item.href) ? "page" : undefined}>
                  <Icon name={item.icon} size={22} />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          {me?.admin ? (
            <p className={s.sheetAdmin}>
              <Link href="/admin">Admin panel</Link>
            </p>
          ) : null}
          <div className={s.sheetRegister}>
            <RegisterButton size="lg" onClick={() => setOpen(false)} />
          </div>
        </nav>
      </div>
    </header>
  );
}
