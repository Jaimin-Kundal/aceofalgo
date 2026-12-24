/** Where a message from the league leads, told from the start of its id. */
const LINKS: Record<string, { href: string; label: string }> = {
  check: { href: "/me#versions-title", label: "See your versions" },
  first: { href: "/me#matches-title", label: "See your matches" },
  out: { href: "/me#matches-title", label: "See the report" },
  end: { href: "/results", label: "See the results" },
};
export const messageLink = (id: string) => LINKS[id.split("-")[0]] ?? null;
