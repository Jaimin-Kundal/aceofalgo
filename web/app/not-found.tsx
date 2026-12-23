import { LinkButton } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="wrap" style={{ paddingBlock: "96px", display: "grid", gap: 20, justifyItems: "start" }}>
      <h1 style={{ fontSize: "clamp(3rem, 10vw, 6rem)" }}>Folded.</h1>
      <p style={{ color: "var(--ink-muted)", maxWidth: "48ch" }}>This page isn’t at the table. It may have moved, or the link has a typo.</p>
      <LinkButton href="/" variant="primary" arrow>
        Back to the start
      </LinkButton>
    </div>
  );
}
