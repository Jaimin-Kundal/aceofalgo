import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { event } from "@/config/event";
import { Avatar } from "@/components/avatar/Avatar";
import { getSession, googleReady, isAdminEmail, localCodeReady, safeNext } from "@/lib/server/auth";
import { GoogleButton } from "@/features/player/GoogleButton";
import { LocalSignIn } from "@/features/player/LocalSignIn";
import s from "@/features/player/signin.module.css";

export const metadata: Metadata = { title: "Register", description: `Register with your @${event.mailDomain} account.` };

const ERRORS: Record<string, string> = {
  domain: `That account is not from the institute. Choose your @${event.mailDomain} account.`,
  again: "Google sign-in did not finish. Please try again.",
};
const FACES = ["river-3", "ace-12", "moss-9"];

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next } = await searchParams;
  const session = await getSession();
  if (session) redirect(isAdminEmail(session.email) && next === "/admin" ? "/admin" : "/me");
  const target = safeNext(next);
  return (
    <div className={`wrap ${s.page}`}>
      <div className={s.copy}>
        <h1 className={s.title}>Take a seat.</h1>
        <p className={s.lede}>
          Sign in with your <strong>@{event.mailDomain}</strong> Google account. That registers you: {event.entry.rule.toLowerCase()}, free, {event.entry.eligibility.toLowerCase()}.
        </p>
        {error ? (
          <p role="alert" className={s.error}>
            {ERRORS[error] ?? ERRORS.again}
          </p>
        ) : null}
        {googleReady() ? (
          <GoogleButton next={target} />
        ) : localCodeReady() ? (
          <LocalSignIn next={target} domain={event.mailDomain} />
        ) : (
          <p className={s.error}>Sign-in is not set up on this server yet. Organisers: see deploy/SETUP.md.</p>
        )}
        <p className={s.small}>We store your name, institute mail and avatar. Your mail is shown only to the organisers.</p>
      </div>
      <div className={s.fan} aria-hidden="true">
        {FACES.map((f, i) => (
          <span key={f} className={s.card} style={{ ["--i" as string]: i - 1 }}>
            <Avatar seed={f} size={150} />
          </span>
        ))}
      </div>
    </div>
  );
}
