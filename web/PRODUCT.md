# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (App Router) with TypeScript, CSS Modules with design tokens as CSS variables, GSAP (ScrollTrigger, SplitText), Lenis and Three.js for motion, MDX for Learn, hand-drawn SVG charts. Deployed on Vercel. Pages read league data through `lib/data.ts` only, from Supabase, or from a file in `.data/` when no Supabase keys are set. Setup: `deploy/SETUP.md`.

## Users

Students at IIITDM Jabalpur, any branch and any year. One person, one bot. The first audience is a first-year who can write a Python class but may never have played poker or trained a model. They browse on phones between classes and build on laptops late at night in the hostel. Organisers edit event details and lessons without touching components.

## Product Purpose

Ace of Algo is a poker bot league. Students write a Python bot (`bot.py`) that plays six-player No-Limit Texas Hold’em on its own, and climb one leaderboard. Everyone is in a single pool from start to finish; rounds run while an organiser has the matches switched on, and whoever is on top when the league is ended is champion. The league exists to teach reinforcement learning through a game everyone already knows. Success: a first-year thinks “I want to build one of those”, registers, and ships a bot.

## Positioning

Every match replays the same 100 deals from every seat across 6 sessions, so luck is cancelled and skill shows. The site proves this by letting visitors watch real bots play real hands in the browser, with the same rules as the league engine.

## Operating Context

Hand histories (“Seat 3 raises to 6”), replays, ratings, a starter kit with `play`, `eval` and `validate`. A community group.

## Capabilities and Constraints

- Pages: Landing, Arena, Learn, History, Leaderboard, Settings, bot profiles, hand replays, sign-in, Your bot (`/me`), Inbox (`/me/inbox`) and Admin (`/admin`).
- Get started (`/start`): six steps, ticked off from what the player has really done. New players land there after their first sign-in.
- Rules (`/rules`): `PROBLEM_STATEMENT.md` as it stands. Every build copies it to `content/rules.md`; edit only the original.
- Results (`/results`): champion, podium, side honours and the final ranking once an organiser ends the league. It is the final leaderboard, not a separate final.
- Registration: Google sign-in, institute mail only (`mailDomain` in `config/event.ts`). Each player builds an avatar from parts and names one bot. Mail addresses are shown only to organisers.
- Admin: start and stop matches, play one round, set the pace, take a player out of the pool, end or reopen the league, clear results.
- Browser TypeScript engine in `lib/poker/` with the league’s rules; house bots Random, Calling Station, Rock, Maniac, Shark (levels 0–4).
- Uploads: `bot.py` up to 1 MB on `/me`. Every version is checked in the sandbox before it plays; a rejected one shows the line and reason and the old version keeps playing. Players see their own strikes, errors and messages; nobody else does except organisers.
- Player bots run only in the Docker sandbox, on a separate computer (`worker/`), never on the website’s server. Rounds need at least one accepted player bot; until then a running league waits and the site says so.
- Admin also opens and closes uploads, cancels a stuck round and shows whether the match computer is online. `/status` shows the public part of that; `/privacy` says what is stored.
- No dates or prizes are shown.

## Brand Commitments

- Name: Ace of Algo. Institute: IIITDM Jabalpur.
- No money is involved, and the organiser chose not to say so on the site: do not add such a line back. The look is inspired by casinos, but nothing may suggest playing for money.
- Cards, chips and icons are the league’s own designs: no copied decks, casino brands or logos.

## Evidence on Hand

No player-written bots or photographs yet. The site shows no made-up results or players: before the first round, pages say there is nothing yet. The five house bots are the league’s own and labelled as such.

## Product Principles

1. Show the machine working: real hands, real rules, never a mock-up of poker.
2. Teach from zero: plain words, one idea at a time, a number before a formula.
3. Fairness is the story: equal cards, rotating seats, open rules.
4. Free and pointless in money terms; valuable in what you learn.

## Accessibility & Inclusion

WCAG AA text contrast in both themes, keyboard access with visible focus, 44 × 44 px controls, suits always shown by shape as well as colour (four-colour deck option), screen-reader announcements for the Arena log, reduced-motion versions of every animation, works at 360 px.
