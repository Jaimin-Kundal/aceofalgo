# Setting up Ace of Algo

The site runs without any accounts: `npm run build && npm start`. Players and results are then saved in `.data/` on this computer.

To try sign-in and the admin panel before Google is connected, make a file called `.env.local` with these two lines, then restart:

```
ADMIN_EMAILS=your-address@example.com
LOCAL_SIGN_IN_CODE=any-8-or-more-characters
```

Open `/admin` and sign in with that address and code. Any made-up `@iiitdmj.ac.in` address works for trying the player side.

To open it to students you need the three things below. All of them have free plans.

## 1. Google sign-in

1. Open console.cloud.google.com, make a project, then "Google Auth Platform". Choose audience "External" and publish the app. If your institute account can make projects, "Internal" is simpler: Google then lets in only institute accounts.
2. Create a client of type "Web application". Add these redirect addresses:
   - `http://localhost:3000/api/auth/google/callback`
   - `https://YOUR-SITE/api/auth/google/callback`
3. Put the client ID and secret in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

The site itself also checks that the address ends in `@iiitdmj.ac.in` (`mailDomain` in `config/event.ts`).

## 2. Organisers

List the organisers' addresses in `ADMIN_EMAILS`, separated by commas, and restart. They sign in at `/admin`.

## 3. Database (needed when hosted)

1. Make a project on supabase.com.
2. Open SQL Editor, paste `supabase/schema.sql`, press Run.
3. Put the project URL and the **secret** key in `SUPABASE_URL` and `SUPABASE_SECRET_KEY`. Never put the secret key in a `NEXT_PUBLIC_` variable.

Supabase pauses free projects after about a week with little activity. Press "Restore" in its dashboard if that happens.

## Hosting

Set `SITE_URL` and `SESSION_SECRET` as well (`openssl rand -hex 32` makes one).

A server that stays on plays each round on time by itself. Vercel sleeps between visits, so there a due round starts with the next visit to a page with the round clock. To keep rounds on time, have a free timer service open `https://YOUR-SITE/api/league` every few minutes. That address is safe to be public: it only plays a round that is already due.
