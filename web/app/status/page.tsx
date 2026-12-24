import { PageBand } from "@/components/ui/PageBand";
import type { Metadata } from "next";
import { getMeta } from "@/lib/data";
import { isOnline } from "@/lib/server/jobs";
import { store } from "@/lib/server/store";
import { formatDateTime } from "@/lib/format";
import { LeagueClock } from "@/features/league/LeagueClock";
import s from "@/features/league/status.module.css";

export const metadata: Metadata = { title: "Status", description: "Whether matches are running, uploads are open and the match computer is working." };
export const dynamic = "force-dynamic";

export default async function StatusPage() {
  const [meta, league, jobs, workers] = await Promise.all([getMeta(), store.getLeague(), store.listJobs(), store.listWorkers()]);
  const online = workers.filter((w) => isOnline(w)).length;
  const seen = workers.map((w) => w.seenAt).sort().at(-1);
  const tables = jobs.filter((j) => j.kind === "match");
  const done = tables.filter((j) => j.status === "done" || j.status === "failed").length;
  const checks = jobs.filter((j) => j.kind === "check").length;
  const rows: [string, React.ReactNode][] = [
    ["Matches", <LeagueClock key="clock" meta={meta} />],
    ["Rounds played", league.openRound === null ? league.round : league.round - 1],
    ["Tables in this round", tables.length ? `${done} of ${tables.length} done` : "No round is being played"],
    ["Uploads", league.state === "ended" ? "Closed: the league has ended" : league.uploadsOpen ? "Open" : "Closed: every bot plays on as it is"],
    ["Uploads waiting for a check", checks],
    ["Match computer", online ? "Online" : seen ? `Offline since ${formatDateTime(seen)}. Uploads and rounds wait and carry on when it is back` : "Not connected yet"],
  ];
  return (
    <div className="wrap">
      <PageBand tone="lilac">
        <h1 className={s.title}>Status</h1>
      </PageBand>
      <table className={s.table}>
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
