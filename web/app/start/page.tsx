import { PageBand } from "@/components/ui/PageBand";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CodeBlock } from "@/components/code/CodeBlock";
import { Terminal } from "@/components/terminal/Terminal";
import { VALIDATE } from "@/components/terminal/runs";
import { Icon } from "@/components/icons/Icon";
import { LinkButton } from "@/components/ui";
import { event } from "@/config/event";
import { progress, STEP_TITLES, type StepId } from "@/features/start/steps";
import { currentPlayer } from "@/lib/server/auth";
import { whyClosed } from "@/lib/server/bots";
import { store } from "@/lib/server/store";
import s from "@/features/start/start.module.css";

export const metadata: Metadata = { title: "Get started", description: "Six steps from registering to your bot’s first match." };

const R = event.rules;
const LIMITS = [
  { term: `${R.maxFileMb} MB`, text: "One bot.py, with any trained weights packed inside it." },
  { term: `${R.actMs} ms`, text: `For every decision, and ${R.resetMs / 1000} s for reset().` },
  { term: "No extras", text: `${R.libraries}. No network and no files.` },
];

export default async function StartPage() {
  const player = await currentPlayer();
  const [versions, reports] = player ? await Promise.all([store.listVersions(player.id), store.listReports(player.id, 1)]) : [[], []];
  const { done, next } = progress({ player, versions, played: reports.length > 0 });
  const latest = versions[0]?.status;
  const closed = player && (await whyClosed(player));

  const body: Record<StepId, ReactNode> = {
    register: player ? (
      <p>{player.inPool ? `You are in the pool as ${player.name}.` : "You are registered, but an organiser has taken your bot out of the pool."}</p>
    ) : (
      <>
        <p>
          Sign in with your @{event.mailDomain} Google account. {event.entry.rule}, free, {event.entry.eligibility.toLowerCase()}.
        </p>
        <LinkButton href="/sign-in?next=/start" variant="primary" arrow>
          Register
        </LinkButton>
      </>
    ),
    name: (
      <>
        <p>The name and avatar appear on the leaderboard and at every table. You can change both any time.</p>
        {player ? (
          <LinkButton href="/me" variant={next === "name" ? "primary" : "secondary"} arrow>
            {done.has("name") ? `Edit ${player.botName}` : "Name your bot"}
          </LinkButton>
        ) : null}
      </>
    ),
    library: (
      <>
        <p>It holds the same game engine the league runs, five house bots to play against, and the upload check. You need Python 3.11 or newer.</p>
        <CodeBlock lang="bash" code="pip install aceofalgo" />
      </>
    ),
    test: (
      <>
        <p>The first command writes a bot that already works. Change it, read how it plays, then run the league’s own check.</p>
        <CodeBlock lang="bash" code={"aceofalgo new my_bot.py\naceofalgo play my_bot.py --hands 5\naceofalgo validate my_bot.py"} />
        <p>
          New to poker or bots? Start with <Link href="/learn/poker-in-10-minutes">Poker in 10 minutes</Link>, then <Link href="/learn/your-first-bot">Your first bot</Link>.
        </p>
      </>
    ),
    upload: (
      <>
        <p>
          {closed
            ? closed
            : latest === "waiting" || latest === "checking"
            ? "Your bot is being checked right now. This takes a moment."
            : latest === "rejected" && !player?.activeVersion
              ? "Your last upload did not pass its check. Your bot’s page shows what to fix."
              : player?.activeVersion
                ? `Version ${player.activeVersion} passed its check and plays in every round.`
                : `When validate says PASSED, upload the file. It plays a trial match first, then joins the next round. You can upload a new version every ${R.uploadMinutes} minutes.`}
        </p>
        {player ? (
          <LinkButton href="/me#upload-title" variant={next === "upload" || next === "library" ? "primary" : "secondary"} arrow>
            {versions.length ? "Open your bot’s page" : "Upload your bot"}
          </LinkButton>
        ) : null}
      </>
    ),
    watch: (
      <>
        <p>
          While the league is running, a round starts every {R.roundMinutes} minutes. Replay any hand, see where your bot loses chips, and upload a better version.
        </p>
        <p className={s.links}>
          <Link href="/leaderboard">Leaderboard</Link>
          <Link href="/history">Match history</Link>
          <Link href="/rules">Full rules</Link>
        </p>
      </>
    ),
  };

  const steps = Object.entries(STEP_TITLES) as [StepId, string][];
  return (
    <div className="wrap">
      <PageBand className={s.head} tone="sun" bot="house-shark">
        <h1 className={s.title}>Get started</h1>
        <p className={s.lede}>{player ? (next ? `${done.size} of ${steps.length} steps done. Next: ${STEP_TITLES[next].toLowerCase()}.` : "All done. Your bot is in the league.") : "Six steps from here to your bot’s first match."}</p>
      </PageBand>
      <div className={s.grid}>
      <ol className={s.steps}>
        {steps.map(([id, title], i) => (
          <li key={id} data-done={done.has(id) || undefined} data-next={(player && id === next) || undefined}>
            <span className={s.no} aria-hidden="true">
              {done.has(id) ? <Icon name="check" size={22} strokeWidth={2.6} /> : i + 1}
            </span>
            <div className={s.body}>
              <h2 className={s.h2}>
                {title}
                {done.has(id) ? <span className="visually-hidden"> (done)</span> : null}
              </h2>
              {body[id]}
            </div>
          </li>
        ))}
      </ol>
      <aside className={s.aside} aria-labelledby="limits-title">
        <h2 id="limits-title" className={s.h2}>
          What the check looks for
        </h2>
        <dl className={s.limits}>
          {LIMITS.map((l) => (
            <div key={l.term}>
              <dt>{l.term}</dt>
              <dd>{l.text}</dd>
            </div>
          ))}
        </dl>
        <Terminal title="Ready to upload" runs={[VALIDATE]} />
      </aside>
      </div>
    </div>
  );
}
