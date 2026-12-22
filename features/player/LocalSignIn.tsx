"use client";

import { useActionState } from "react";
import { localSignIn } from "@/app/sign-in/actions";
import { btnClass, uiStyles } from "@/components/ui";
import s from "./signin.module.css";

export function LocalSignIn({ next, domain }: { next: string; domain: string }) {
  const [error, action, busy] = useActionState(localSignIn, null);
  return (
    <form action={action} className={s.form}>
      <p className={s.small}>Google sign-in is not connected yet, so this copy uses a test sign-in with the code from .env.local.</p>
      <input type="hidden" name="next" value={next} />
      <label>
        Institute mail
        <input className={uiStyles.input} name="email" type="email" required autoComplete="email" placeholder={`you@${domain}`} />
      </label>
      <label>
        Test code
        <input className={uiStyles.input} name="code" type="password" required autoComplete="off" />
      </label>
      {error ? (
        <p role="alert" className={s.error}>
          {error}
        </p>
      ) : null}
      <button className={btnClass("primary", "lg")} disabled={busy}>
        {busy ? "Signing in" : "Sign in"}
      </button>
    </form>
  );
}
