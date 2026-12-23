# Setting up Ace of Algo

The league has two parts: the **website**, and the **worker** that runs players’ bots. On one computer both work without any accounts; see [README.md](README.md). Players and results are then saved in `web/.data/`.

To try sign-in and the admin panel before Google is connected, make a file called `web/.env.local` with these two lines, then restart:

```
ADMIN_EMAILS=your-address@example.com
LOCAL_SIGN_IN_CODE=any-8-or-more-characters
```

Open `/admin` and sign in with that address and code. Any made-up `@iiitdmj.ac.in` address works for trying the player side.

To open it to students you need the five things below. 1 to 3 have free plans.

## 1. Google sign-in

1. Open console.cloud.google.com, make a project, then "Google Auth Platform". Choose audience "External" and publish the app. If your institute account can make projects, "Internal" is simpler: Google then lets in only institute accounts.
2. Create a client of type "Web application". Add these redirect addresses:
   - `http://localhost:3000/api/auth/google/callback`
   - `https://YOUR-SITE/api/auth/google/callback`
3. Put the client ID and secret in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

The site itself also checks that the address ends in `@iiitdmj.ac.in` (`mailDomain` in `web/config/event.ts`).

## 2. Organisers

List the organisers' addresses in `ADMIN_EMAILS`, separated by commas, and restart. They sign in at `/admin`.

## 3. Database (needed when hosted)

1. Make a project on supabase.com.
2. Open SQL Editor, paste `supabase/schema.sql`, press Run. Do this again after an update that changes the file; it keeps your data.
3. Put the project URL and the **secret** key in `SUPABASE_URL` and `SUPABASE_SECRET_KEY`. Never put the secret key in a `NEXT_PUBLIC_` variable.

Supabase pauses free projects after about a week with little activity. The worker's questions keep it awake while it runs. Press "Restore" in its dashboard if it happens anyway.

## 4. Website hosting

Any host that runs Next.js works. The website is in the `web` folder, so set that as the root folder (on Vercel: "Root Directory"). Set everything from `web/.env.example` except `LOCAL_SIGN_IN_CODE`. `openssl rand -hex 32` makes a good `SESSION_SECRET`, and another one for `WORKER_TOKEN`.

Vercel's free plan is for personal, non-commercial use and has monthly limits. Check that it fits your event.

## 5. The match computer

Players' bots never run on the website's server. They need a computer that stays on, with Ubuntu 24.04 or newer, at least 2 CPU cores and 4 GB of memory. A lab machine works: it needs no public address, only an internet connection.

**Use a computer that holds nothing else important.** Every bot runs in a locked container without network or files, but it is still a stranger's code.

```
sudo git clone YOUR-REPOSITORY /opt/aceofalgo
sudo /opt/aceofalgo/deploy/setup.sh
sudo nano /etc/aceofalgo.env          # SITE_URL, and the same WORKER_TOKEN as on the website
sudo systemctl start aceofalgo-worker
```

| To | Run |
| --- | --- |
| Watch it work | `journalctl -fu aceofalgo-worker` |
| Update it after updating the website | `sudo /opt/aceofalgo/deploy/update.sh` |
| Stop it after the current match | `sudo systemctl stop aceofalgo-worker` |

A table of six players' bots takes about 10 seconds, so one worker plays roughly 80 tables (480 bots) in a 15-minute round. Raise `WORKER_JOBS` on a bigger machine to go faster.

If the worker is off, nothing is lost: uploads and rounds wait. `/admin` and `/status` show whether it is online. If the website and the worker have different versions of the library, the worker waits and `/admin` says so.

## 6. Publishing the library

This lets players run `pip install aceofalgo` instead of downloading the starter kit. Publishing is public and a version number can never be used twice. You need this repository on GitHub.

Once:

1. Make an account on pypi.org, confirm your mail and turn on two-factor sign-in.
2. Open pypi.org/manage/account/publishing and, under "Add a new pending publisher" for GitHub, enter: project `aceofalgo`, owner `Jaimin-Kundal`, repository `aceofalgo`, workflow `release.yml`, environment `pypi`.
3. On GitHub, open the repository's Settings, then Environments, and make one called `pypi`.

For every release:

1. Raise `__version__` in `aceofalgo/__init__.py` (the first one can stay `0.1.0`), run `python scripts/build_kit.py`, commit and push.
2. `git tag v0.1.0 && git push origin v0.1.0`, with the same number. GitHub tests, builds and publishes it.

After the first release, set `libraryOnPip: true` in `web/config/event.ts`, so the website shows the pip command. If a later release changes the engine, update the website and the match computer too, so players test against the same engine.

## Running the league

1. Open `/admin` and press "Start matches". A new round starts every 15 minutes, or at the pace you pick.
2. If a round is stuck, `/admin` says why and lets you cancel it. A cancelled round does not count.
3. To finish fairly, close uploads, let the bots play on for a day or so, then press "End the league". The champion and the final ranking appear on `/results`, and every ranked player gets a message.

Until the first player’s bot passes its check there is nothing to play, so a started league waits and begins its first round at that moment. The worker’s questions keep rounds on time, also on hosting that sleeps between visits, such as Vercel.
