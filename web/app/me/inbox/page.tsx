import { PageBand } from "@/components/ui/PageBand";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LinkButton } from "@/components/ui";
import { Messages } from "@/features/player/Messages";
import { currentPlayer } from "@/lib/server/auth";
import { store } from "@/lib/server/store";
import s from "@/features/player/player.module.css";

export const metadata: Metadata = { title: "Inbox", robots: { index: false } };

/** Older messages stay stored but are not shown. */
const SHOWN = 100;

export default async function InboxPage() {
  const player = await currentPlayer();
  if (!player) redirect("/me");
  const notices = await store.listNotices(player.id, SHOWN);
  return (
    <div className="wrap">
      <PageBand className={s.head} tone="sky">
        <h1 className={s.pageTitle}>Inbox</h1>
        <p className={s.muted}>Only you and the organisers can see these. The league never sends mail.</p>
      </PageBand>
      <div className={s.inbox}>
        {notices.length ? <Messages notices={notices} markRead={notices.some((n) => !n.read)} links /> : <p>Nothing yet. You hear from the league here when your bot is checked and after its first match.</p>}
        <LinkButton href="/me">Back to your bot</LinkButton>
      </div>
    </div>
  );
}
