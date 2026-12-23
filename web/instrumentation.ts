/**
 * On a server that stays on, checks every 10 seconds whether a round is due.
 * Hosts that sleep between visits (Vercel) rely on visits or an outside timer
 * calling /api/league instead: see deploy/SETUP.md.
 */
export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.VERCEL) return;
  const url = `http://127.0.0.1:${process.env.PORT || 3000}/api/league`;
  setInterval(() => fetch(url).catch(() => {}), 10_000).unref();
}
