import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { currentAdmin, getSession } from "@/lib/server/auth";
import { store, usingSupabase } from "@/lib/server/store";
import { getMeta } from "@/lib/data";
import { AdminPanel } from "@/features/admin/AdminPanel";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const maxDuration = 60;

export default async function AdminPage() {
  if (!(await getSession())) redirect("/sign-in?next=/admin");
  // Everyone else sees the ordinary "no such page".
  if (!(await currentAdmin())) notFound();
  const [league, players, matches, log, meta] = await Promise.all([store.getLeague(), store.listPlayers(), store.listMatches(6), store.listLog(12), getMeta()]);
  return <AdminPanel league={league} players={players.reverse()} matches={matches} log={log} meta={meta} storage={usingSupabase ? "Supabase" : "a file on this computer"} />;
}
