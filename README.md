# Ace of Algo

A poker bot league for IIITDM Jabalpur. Students write a Python bot that plays six-player No-Limit Texas Hold’em on its own and climb one leaderboard. No money is involved: chips are points only.

**For players:** the full rules are in [PROBLEM_STATEMENT.md](PROBLEM_STATEMENT.md). **For organisers:** [SETUP.md](SETUP.md) puts the league online.

## Try it on one computer

You need Node 24, Python 3.11 or newer and Docker.

```
cd web && npm install && cd ..
docker build -f docker/Dockerfile -t aceofalgo-sandbox .
./restart.sh                       # the website, http://localhost:3000
python worker/worker.py            # in a second terminal: checks uploads, plays matches
```

The website also runs without the worker. Uploads and rounds with players’ bots then wait until it is started.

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
| `supabase/` | Database tables and their test |
| `deploy/` | Setup for the computer that runs the worker |
| [web/PRODUCT.md](web/PRODUCT.md), [web/DESIGN.md](web/DESIGN.md) | Product and design decisions |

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

- [ ] Google sign-in client, Supabase project, website hosting and a computer for the worker: [SETUP.md](SETUP.md)
- [ ] Read the 10 lessons and remove `draft: true` from each
- [ ] Choose a licence, then publish the library to pip: [SETUP.md](SETUP.md), part 6
- [ ] Read sections 4 to 8 of `PROBLEM_STATEMENT.md`, which were written to match what the league does
- [ ] Community link and contact address in `web/config/event.ts` (hidden until set)
