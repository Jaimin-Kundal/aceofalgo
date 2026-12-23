import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { currentAdmin, getSession } from "@/lib/server/auth";
import { store, usingSupabase } from "@/lib/server/store";
import { isOnline } from "@/lib/server/jobs";
import engine from "@/config/engine.json";
import { getMeta } from "@/lib/data";
import { AdminPanel } from "@/features/admin/AdminPanel";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const maxDuration = 60;

export default async function AdminPage() {
  if (!(await getSession())) redirect("/sign-in?next=/admin");
  // Everyone else sees the ordinary "no such page".
  if (!(await currentAdmin())) notFound();
  const [league, players, matches, log, meta, jobs, workers] = await Promise.all([store.getLeague(), store.listPlayers(), store.listMatches(6), store.listLog(12), getMeta(), store.listJobs(), store.listWorkers()]);
  const left = (kind: string) => jobs.filter((j) => j.kind === kind && (j.status === "waiting" || j.status === "running")).length;
  const work = {
    workers: workers.map((w) => ({ ...w, online: isOnline(w), upToDate: w.engine === engine.engine })),
    tables: { left: left("match"), of: jobs.filter((j) => j.kind === "match").length },
    checks: left("check"),
    failed: jobs.filter((j) => j.kind === "check" && j.status === "failed").map((j) => ({ id: j.id, error: j.error ?? "unknown" })),
  };
  return <AdminPanel work={work} league={league} players={players.reverse()} matches={matches} log={log} meta={meta} storage={usingSupabase ? "Supabase" : "a file on this computer"} />;
}
