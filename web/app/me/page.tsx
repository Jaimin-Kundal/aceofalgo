import { PageBand } from "@/components/ui/PageBand";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentPlayer, getSession, isAdminEmail } from "@/lib/server/auth";
import { signOut } from "@/app/sign-in/actions";
import { PlayerEditor } from "@/features/player/PlayerEditor";
import { BotPanel } from "@/features/player/BotPanel";
import { progress, STEP_TITLES } from "@/features/start/steps";
import { nextUploadAt, whyClosed } from "@/lib/server/bots";
import { store } from "@/lib/server/store";
import { Button, LinkButton } from "@/components/ui";
import s from "@/features/player/player.module.css";

export const metadata: Metadata = { title: "Your bot", robots: { index: false } };

export default async function MePage() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const player = await currentPlayer();
  const [versions, notices, reports, closed] = player ? await Promise.all([store.listVersions(player.id), store.listNotices(player.id, 20), store.listReports(player.id, 10), whyClosed(player)]) : [[], [], [], null];
  const start = player ? progress({ player, versions, played: reports.length > 0 }) : null;
  return (
    <div className="wrap">
      <PageBand className={s.head} tone="lilac">
        <h1 className={s.pageTitle}>Your bot</h1>
        <p className={s.muted}>{session.email}</p>
        <form action={signOut}>
          <Button type="submit" variant="quiet">
            Sign out
          </Button>
        </form>
      </PageBand>
      {start?.next && !player?.activeVersion ? (
        <p className={s.next}>
          <span>
            {start.done.size} of {Object.keys(STEP_TITLES).length} steps done. Next: {STEP_TITLES[start.next].toLowerCase()}.
          </span>
          <LinkButton href="/start" arrow>
            Open the guide
          </LinkButton>
        </p>
      ) : null}
      {player ? (
        <PlayerEditor player={{ id: player.id, name: player.name, botName: player.botName, style: player.style, avatar: player.avatar, inPool: player.inPool, version: player.activeVersion }}>
          <BotPanel versions={versions} active={player.activeVersion} closed={closed} nextUploadAt={nextUploadAt(versions[0])} notices={notices.slice(0, 3)} unread={notices.filter((n) => !n.read).length} reports={reports} />
        </PlayerEditor>
      ) : (
        <div className={s.organiser}>
          <p>You are signed in as an organiser. Only institute accounts get a bot.</p>
          {isAdminEmail(session.email) ? (
            <LinkButton href="/admin" variant="primary" arrow>
              Open the admin panel
            </LinkButton>
          ) : null}
        </div>
      )}
    </div>
  );
}
