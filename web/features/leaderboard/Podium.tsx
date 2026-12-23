import Link from "next/link";
import type { Bot, Rating } from "@/lib/types";
import { Avatar } from "@/components/avatar/Avatar";
import s from "./leaderboard.module.css";

/** The top three players' bots. */
export function Podium({ top, bots }: { top: Rating[]; bots: Record<string, Bot> }) {
  return (
    <ol className={s.podium} aria-label="Top three">
      {top.slice(0, 3).map((r, i) => {
        const b = bots[r.botId];
        return (
          <li key={r.botId} className={s.step} data-place={i + 1}>
            <span className={s.podiumBot}>
              <Avatar config={b.avatar} seed={b.id} size={72} />
              <Link href={`/bots/${b.id}`} className="tap-link">{b.name}</Link>
              <span>{b.owner}</span>
            </span>
            <span className={s.block}>
              <span className={s.blockPlace}>{i + 1}</span>
              <span className="num">{Math.round(r.cautious)}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
