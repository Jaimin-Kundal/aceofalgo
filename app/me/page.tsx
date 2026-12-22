import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentPlayer, getSession, isAdminEmail } from "@/lib/server/auth";
import { signOut } from "@/app/sign-in/actions";
import { PlayerEditor } from "@/features/player/PlayerEditor";
import { Button, LinkButton } from "@/components/ui";
import s from "@/features/player/player.module.css";

export const metadata: Metadata = { title: "Your bot", robots: { index: false } };

export default async function MePage() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const player = await currentPlayer();
  return (
    <div className="wrap">
      <header className={s.head}>
        <h1 className={s.pageTitle}>Your bot</h1>
        <p className={s.muted}>{session.email}</p>
        <form action={signOut}>
          <Button type="submit" variant="quiet">
            Sign out
          </Button>
        </form>
      </header>
      {player ? (
        <PlayerEditor player={{ id: player.id, name: player.name, botName: player.botName, style: player.style, avatar: player.avatar, inPool: player.inPool }} />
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
