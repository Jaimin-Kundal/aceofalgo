import Link from "next/link";
import { getBotMap, getMeta, getRatings } from "@/lib/data";
import s from "./banner.module.css";

/** One line above the header when the league is paused or over. */
export async function LeagueBanner() {
  const meta = await getMeta();
  if (meta.state !== "ended" && !meta.uploadsOpen) {
    return (
      <p className={`night ${s.banner}`}>
        <span className={s.dot} aria-hidden="true" />
        Uploads are closed. {meta.state === "running" ? "The last rounds decide the champion." : "Matches are paused."}
      </p>
    );
  }
  if (!meta.updatedAt || meta.state === "running") return null;
  if (meta.state === "stopped") {
    return (
      <p className={`night ${s.banner}`}>
        <span className={s.dot} aria-hidden="true" />
        Matches are paused. You can still register and edit your bot.
      </p>
    );
  }
  const [ratings, bots] = await Promise.all([getRatings(), getBotMap()]);
  const champion = ratings.find((r) => bots[r.botId] && !bots[r.botId].isHouse);
  return (
    <p className={`night ${s.banner}`}>
      <span>
        The league has ended.{champion ? ` Champion: ${bots[champion.botId].name}.` : ""} <Link href="/leaderboard">See the leaderboard</Link>
      </span>
    </p>
  );
}
