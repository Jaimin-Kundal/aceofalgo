/** The address of a played league match, or null on a site without one (run check-bots.mjs to play one). */
export async function liveMatch(base) {
  const html = await fetch(base + "/history").then((r) => r.text());
  return html.match(/\/history\/s\d+-r\d+-t\d+/)?.[0] ?? null;
}
