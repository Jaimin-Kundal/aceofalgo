# Setting up Ace of Algo

The league has two parts: the **website**, and the **worker** that runs players’ bots. This page is for organisers; players only need the [README](../README.md).

## On one computer

This needs no accounts. Players and results are saved in `web/.data/`.

You need Node 24, Python 3.11 or newer and Docker.

```
git clone https://github.com/Jaimin-Kundal/aceofalgo.git && cd aceofalgo
cd web && npm install && cd ..
docker build -f docker/Dockerfile -t aceofalgo-sandbox .
./restart.sh                       # the website, http://localhost:3000
python worker/worker.py            # in a second terminal: checks uploads, plays matches
```

The website also runs without the worker. Uploads and rounds with players’ bots then wait until it is started.


To try sign-in and the admin panel before Google is connected, make a file called `web/.env.local` with these two lines, then restart:

```
ADMIN_EMAILS=your-address@example.com
LOCAL_SIGN_IN_CODE=any-8-or-more-characters
```

Open `/admin` and sign in with that address and code. Any made-up `@iiitdmj.ac.in` address works for trying the player side.

## Online

To open it to students you need parts 1 to 5 below. The first three have free plans.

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
2. Create the tables: `supabase link --project-ref YOUR-PROJECT`, then `supabase db push --remote`. Do the push again after an update, before updating the website; it keeps your data. [supabase/README.md](../supabase/README.md) has the details, a way without the command line, and how to make backups.
3. Put the project URL and the **secret** key in `SUPABASE_URL` and `SUPABASE_SECRET_KEY`. Never put the secret key in a `NEXT_PUBLIC_` variable.

Room: the newest 1,000 matches keep their hands, about 50 MB in all. Results are kept for good, about 2 KB per match. With 50 bots that is under 2 MB a day; with 300 bots about 10 MB a day, so the free plan's 500 MB lasts around five weeks. Longer rounds slow this down.

To delete a player's account, delete their row in the `players` table. Their uploads, reports and messages go with it.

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

**No spare computer?** Rent one on Google Cloud. From your own computer, with the [gcloud tool](https://cloud.google.com/sdk/docs/install) and a project that has billing:

```
gcloud auth login
PROJECT=your-project ./deploy/gcp/create.sh
```

It says what it will create, asks first, installs the worker, and prints the last steps. The machine (2 CPU cores, 8 GB, Mumbai) is billed for as long as it runs, so stop it between events and run `./deploy/gcp/delete.sh` when the league is over. Check the price in Google's [calculator](https://cloud.google.com/products/calculator) and set a budget alert in the billing page first.

| To | Run |
| --- | --- |
| Watch it work | `journalctl -fu aceofalgo-worker` |
| Update it after updating the website | `sudo /opt/aceofalgo/deploy/update.sh` |
| Stop it after the current match | `sudo systemctl stop aceofalgo-worker` |

A table of six players' bots takes about 10 seconds, so one worker plays roughly 80 tables (480 bots) in a 15-minute round. Raise `WORKER_JOBS` on a bigger machine to go faster.

If the worker is off, nothing is lost: uploads and rounds wait. `/admin` and `/status` show whether it is online. If the website and the worker have different versions of the library, the worker waits and `/admin` says so.

## 6. Publishing the library

Players install the library with `pip install aceofalgo`. Version 0.1.0 is on pypi.org/project/aceofalgo. PyPI trusts the workflow `.github/workflows/release.yml`, so there is no password to store. To publish the next version:

1. Raise `__version__` in `aceofalgo/__init__.py`, run `python scripts/build_kit.py`, commit, and push to `main`. A version number can never be used twice.
2. `git tag v0.1.1 && git push origin v0.1.1`, with the same number. GitHub tests, builds and publishes it.

If the engine changed, update the website and the match computer too, so players test against the same engine.

## Running the league

1. Open `/admin` and press "Start matches". A new round starts every 15 minutes, or at the pace you pick.
2. If a round is stuck, `/admin` says why and lets you cancel it. A cancelled round does not count.
3. To finish fairly, close uploads, let the bots play on for a day or so, then press "End the league". The champion and the final ranking appear on `/results`, and every ranked player gets a message.

Until the first player’s bot passes its check there is nothing to play, so a started league waits and begins its first round at that moment. The worker’s questions keep rounds on time, also on hosting that sleeps between visits, such as Vercel.

## How it fits together

1. A player uploads `bot.py` on the website, which stores it and queues a check.
2. The **worker** asks the website for work, runs the bot in a locked Docker container and reports the result. It can run on any computer: it only makes outgoing calls, and never gets the database keys.
3. When a round is due, the website draws the tables. The worker plays them, and the website saves ratings, hands and reports once the whole round is in.

| Path | What it holds |
| --- | --- |
| `web/` | The website: Next.js, TypeScript, Three.js, GSAP |
| `web/config/event.ts` | Event details and rules shown on the site |
| `web/content/learn/` | Lessons |
| `PROBLEM_STATEMENT.md` | The rules, also shown on the site at `/rules` |
| `web/lib/server/` | Sign-in, storage, uploads, the job queue and rounds |
| `aceofalgo/` | The league library in Python: engine, house bots, tools and sandbox |
| `worker/` | The program that runs players’ bots |
| `docker/` | The sandbox image |
| `starter-kit/`, `examples/` | What players download. `python scripts/build_kit.py` rebuilds it after a change to the library |
| [supabase/](../supabase/README.md) | Database design, migrations and their test |
| `deploy/` | Setup for the computer that runs the worker; `deploy/gcp/` rents one on Google Cloud |
| [web/PRODUCT.md](../web/PRODUCT.md), [web/DESIGN.md](../web/DESIGN.md) | Product and design decisions |

## Tests

```
pip install -e ".[dev]"
python -m pytest                                 # library, worker, lessons, starter kit
ACEOFALGO_DOCKER_TESTS=1 python -m pytest tests/test_sandbox.py
cd web && npm test && npm run typecheck
./supabase/test.sh                               # database, on throwaway containers
```

GitHub runs all of these on every pull request. `web/scripts/check-*.mjs` test the site in a real browser; each file says how to start it.

## Status on 23 December 2026

Everything a player needs works from start to finish: register, upload, check, play, climb.

**Left before opening it to students**

- [ ] Google sign-in client, Supabase project, website hosting and a computer for the worker: parts 1 to 5 above
- [ ] Read the 10 lessons and remove `draft: true` from each
- [ ] Read sections 4 to 8 of `PROBLEM_STATEMENT.md`, which were written to match what the league does
- [ ] Community link and contact address in `web/config/event.ts` (hidden until set)
