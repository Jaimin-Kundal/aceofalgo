# Ace of Algo

**Six seats. No humans. Every chip is played by code.**

Ace of Algo is a poker bot league for IIITDM Jabalpur. Students write a Python bot that plays six-player No-Limit Texas Hold’em on its own, upload one file, and climb one leaderboard. It exists to teach reinforcement learning through a game everyone already knows.

No money is involved: entry is free and chips are points only.

![The home page: “Teach a machine to bluff”, next to a 3D poker table where house bots play a hand](docs/site.jpg)

## What is in it

- **A league that runs itself.** While matches are switched on, a round starts every 15 minutes, ratings update and every hand can be replayed.
- **A Python library** with the same engine the league uses, five house bots to beat, and the upload check, so a bot behaves the same at home and in the league.
- **Ten illustrated lessons**, from the rules of poker to training a network by self-play.
- **An arena** in the browser to watch the house bots play.
- **A sandbox.** Players’ bots run in a locked Docker container without network or files.
- **An admin page** to start, stop and end the league.

## Write a bot

You need Python 3.11 or newer.

```
git clone https://github.com/Jaimin-Kundal/aceofalgo.git
cd aceofalgo
pip install .
aceofalgo new my_bot.py                 # a bot that already works
aceofalgo play my_bot.py --hands 5      # watch it play
aceofalgo eval my_bot.py --matches 5    # measure it against the house bots
aceofalgo validate my_bot.py            # the check it gets when you upload it
```

A bot is one class. This one plays its good hands and folds the rest:

```python
# Player: Your Name (Roll No.)
# Bot: My First Bot
from aceofalgo import equity


class Bot:
    def reset(self, seat, config, seed):
        pass                                # start of every 100 hands

    def act(self, obs):
        win = equity(obs.hole_cards, obs.board, opponents=len(obs.active) - 1)
        if win > 0.6:
            return 3                        # raise the pot
        if win > 0.3 or not obs.to_call:
            return 1                        # check or call
        return 0                            # fold

    def on_hand_end(self, result):
        pass                                # who won, and the cards shown
```

[PROBLEM_STATEMENT.md](PROBLEM_STATEMENT.md) has the full rules: what a bot sees, what it may do, the time limits and how the ladder works.

## Run the league on one computer

You need Node 24, Python 3.11 or newer and Docker.

```
cd web && npm install && cd ..
docker build -f docker/Dockerfile -t aceofalgo-sandbox .
./restart.sh                       # the website, http://localhost:3000
python worker/worker.py            # in a second terminal: checks uploads, plays matches
```

The website also runs without the worker. Uploads and rounds with players’ bots then wait until it is started.

[SETUP.md](SETUP.md) explains how to try sign-in and the admin page, and how to put the league online.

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
- [ ] Publish the library to pip: [SETUP.md](SETUP.md), part 6
- [ ] Read sections 4 to 8 of `PROBLEM_STATEMENT.md`, which were written to match what the league does
- [ ] Community link and contact address in `web/config/event.ts` (hidden until set)

## Licence

[MIT](LICENSE) © 2026 Jaimin Kundal
