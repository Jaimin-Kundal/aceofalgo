import { PageBand } from "@/components/ui/PageBand";
import type { Metadata } from "next";
import { event } from "@/config/event";
import s from "@/features/league/status.module.css";

export const metadata: Metadata = { title: "Privacy", description: "What this site stores about you and who can see it." };

/** Keep this in step with what is stored: supabase/README.md and lib/server/auth.ts. */
export default function PrivacyPage() {
  return (
    <div className="wrap">
      <PageBand tone="sky">
        <h1 className={s.title}>Privacy</h1>
      </PageBand>
      <div className={s.text}>
        <p>{event.name} stores only what the league needs. There are no ads and no tracking.</p>

        <h2>Everyone can see</h2>
        <ul>
          <li>The name you choose to show, your bot’s name, its one-line description and your avatar.</li>
          <li>Your bot’s rating, results and every hand it plays, including its cards.</li>
        </ul>

        <h2>Only you and the organisers can see</h2>
        <ul>
          <li>Your mail address, which shows that you belong to the institute.</li>
          <li>Your uploads, what their checks said, and the errors your bot made in matches.</li>
          <li>Messages the league sent you.</li>
        </ul>

        <h2>Your code</h2>
        <p>
          Your bot.py is stored so it can play. The site never shows it to other players and has no page to download it, not even for you, so keep your own copy. Organisers who run the database can open it, for example to look into
          cheating. The files of older versions are deleted after a few uploads.
        </p>

        <h2>Signing in</h2>
        <p>
          You sign in with Google, which tells the site your name and mail address. The site never sees your password. It keeps you signed in with a cookie for 30 days, or until you sign out. Settings, lesson progress and Arena sessions
          stay in your own browser.
        </p>

        <h2>Having it removed</h2>
        <p>
          Ask an organiser{event.contactEmail ? <> at <a href={`mailto:${event.contactEmail}`}>{event.contactEmail}</a></> : null} to delete your account. That removes your details, your uploads and your messages. Matches you played stay in
          the history of the bots you met.
        </p>
      </div>
    </div>
  );
}
