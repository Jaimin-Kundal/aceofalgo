"use client";

import Link from "next/link";
import { useEffect } from "react";
import type { Notice } from "@/lib/server/types";
import { Icon } from "@/components/icons/Icon";
import { refreshMe } from "@/components/nav/useMe";
import { Tag } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { readMessages } from "@/app/me/actions";
import { messageLink } from "./messageLink";
import s from "./bot.module.css";

/** Messages from the league. `markRead` once the player has every new one in front of them. */
export function Messages({ notices, markRead, links }: { notices: Notice[]; markRead: boolean; links?: boolean }) {
  useEffect(() => {
    if (markRead) readMessages().then(refreshMe, () => {});
  }, [markRead]);
  return (
    <ul className={s.notices}>
      {notices.map((n) => {
        const link = links ? messageLink(n.id) : null;
        return (
          <li key={n.id} data-tone={n.tone}>
            <Icon name={n.tone === "good" ? "check" : n.tone === "bad" ? "close" : "info"} size={18} />
            <span>
              {n.text} {link ? <Link href={link.href}>{link.label}</Link> : null} {n.read ? null : <Tag accent>New</Tag>}
            </span>
            <span className={s.muted}>{formatDateTime(n.at)}</span>
          </li>
        );
      })}
    </ul>
  );
}
