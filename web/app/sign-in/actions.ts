"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { checkLocalCode, endSession, isAdminEmail, landing, safeNext, startSession } from "@/lib/server/auth";

/** Trying the site on one computer before Google sign-in is set up. */
export async function localSignIn(_: string | null, form: FormData): Promise<string | null> {
  const email = String(form.get("email") ?? "").trim();
  if (!checkLocalCode(String(form.get("code") ?? ""))) return "That code is not right. It is LOCAL_SIGN_IN_CODE in the file .env.local.";
  const https = (await headers()).get("x-forwarded-proto") === "https";
  const session = await startSession(email, email.split("@")[0], https);
  if (!session) return "Use an institute address, or one listed in ADMIN_EMAILS.";
  const next = safeNext(String(form.get("next")));
  redirect(next === "/me" && isAdminEmail(email) ? "/admin" : landing(next, session.isNew));
}

export async function signOut() {
  await endSession();
  redirect("/sign-in");
}
