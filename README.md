# Ace of Algo

A poker bot league for IIITDM Jabalpur. Students write a Python bot that plays six-player No-Limit Texas Hold’em on its own and climb one leaderboard. No money is involved: chips are points only.

This repository is the league website: Next.js, TypeScript, Three.js and GSAP, with Supabase for storage.

```
npm install
npm run build && npm start     # http://localhost:3000
npm test && npm run typecheck
```

It runs without any accounts. `./restart.sh` stops a running copy, rebuilds and starts it again. Google sign-in, organisers, the database and hosting are covered in [SETUP.md](SETUP.md).

## Status on 22 December 2026

The website, registration, admin panel and live rounds work. **Players cannot upload or run their own bots yet**, so live rounds are played by 17 built-in bots and registered players wait in the pool. The site says so.

### Done

**Website**
- Landing page with a 3D table that plays a real hand, a five-card roadmap, rules and FAQ
- Arena: pick six bots and watch them play in the browser, or replay league hands
- Learn: 10 lessons with interactive demos (all still marked as drafts)
- History: matches, single hands and replays
- Leaderboard and bot profiles with rating charts
- Settings: theme, table style, four-colour deck, reduced motion
- A card that sweeps across the screen between pages

**League**
- Poker engine in TypeScript: betting, side pots, showdown, and 100 deals replayed from all six seats
- Five house bots and 12 demo bots
- Elo ratings, with the leaderboard ordered by a cautious rating
- Rounds on a timer, protected against two servers playing the same round
- Sample results shown until the first live round

**Players and organisers**
- Google sign-in limited to `@iiitdmj.ac.in`, plus a test sign-in for local use
- One bot per person, with a name, style and custom avatar
- Admin panel: start and stop matches, play one round, set the pace, remove a player from the pool, end or reopen the league, clear results
- Storage in Supabase, or in a local file when no keys are set

### Remaining

**1. Player bots (the main missing piece)**
- [ ] Upload page for `bot.py`, with checks before a bot is accepted (1 MB limit, required methods, a trial run)
- [ ] Storage for uploaded files and their versions
- [ ] A sandbox that runs Python 3.11 bots with no network or file access, 512 MB of memory, time limits and strikes
- [ ] A machine to run that sandbox, separate from the website’s hosting
- [ ] Player bots in live rounds, with house bots filling empty seats
- [ ] Error and strike reports for each player

**2. Starter kit**
- [ ] The Python league library, sample bot, and the `play`, `eval` and `validate` tools that the lessons already mention
- [ ] A check that the Python and TypeScript engines give the same results
- [ ] Its link in `config/event.ts`

**3. Going live**
- [ ] Google sign-in client
- [ ] Supabase project, then its test, which is skipped by default: `SUPABASE_TEST=1` on a throwaway project, because it clears results
- [ ] Hosting, with `SITE_URL` and `SESSION_SECRET` set
- [ ] A timer that opens `/api/league` every few minutes, if hosted on Vercel

**4. Content and decisions for the organisers**
- [ ] Review the 10 lessons and remove their draft labels
- [ ] Community group link and contact address in `config/event.ts` (hidden until set)
- [ ] The rest of `PROBLEM_STATEMENT.md`, which stops partway through section 4
- [ ] Update that file to the current format. It still describes teams, a gate bot and a final

## Current league format

One person, one bot. One pool from start to finish, with no teams and no final. Organisers start and stop the matches, and whoever tops the leaderboard when they end the league is champion. Where `PROBLEM_STATEMENT.md` disagrees, this is the current version.

## Where things are

| Path | What it holds |
| --- | --- |
| `config/event.ts` | Event details and rules shown on the site |
| `content/learn/` | Lessons |
| `lib/poker/` | Poker engine and built-in bots |
| `lib/server/` | Sign-in, storage and the round runner |
| `features/`, `components/`, `app/` | Pages and interface |
| `scripts/` | Browser checks: pages, keyboard, contrast, flows, speed |
| `supabase/schema.sql` | Database tables |
| [PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md) | Product and design decisions |
