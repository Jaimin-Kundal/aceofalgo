# Ace of Algo 2027 problem statement

Dec 21, 2026

**Six seats. No humans. Every chip is played by code.**

Ace of Algo is a poker bot league: build a Python bot that plays six-player No-Limit Texas Hold’em on its own. It plays a live practice ladder with a new round every 15 minutes. Then it has to get past a secret gate bot and win the final round robin. Teams of 1 or 2, any branch, any year, at IIITDM Jabalpur.

**No money, ever.** Entry is free. Chips are points only: they cannot be bought, sold or exchanged for anything. The league exists to teach reinforcement learning (RL) through a game everyone already knows, so a full Learn track and weekly workshops come with it.

## 1. Your bot

Your submission is one file, `bot.py`, that starts with three comment lines and defines a class named `Bot`:

```python
# Team: Your Team Name
# Members: Name One (Roll No.), Name Two (Roll No.)
# Bot: Your Bot's Name

class Bot:
    def reset(self, seat, config, seed):
        # Called once at the start of every session.
        # Load weights and build tables here (up to 2 s).
        ...

    def act(self, obs):
        # Called every time it is your turn to act.
        # Return 0-4, or ("raise", amount) for an exact raise.
        return 1

    def on_hand_end(self, result):
        # Called after every hand: who won, chips moved,
        # and the cards shown at showdown.
        ...
```

- The bot is loaded once per session (100 hands, see section 2) and stays loaded between hands, so it may remember things about its opponents for the whole session. Every session starts a fresh process, so nothing carries over between sessions or matches.
- `print()` is fine for debugging locally. Its output is discarded in the arena.
- Use the league library for the rules and hand strength. Never hard-code poker rules yourself.

### What your bot sees

`act(obs)` receives a read-only `obs` object:

| Field | Meaning |
| --- | --- |
| `seat` | Your seat this hand, 0 to 5 |
| `button` | The dealer’s seat |
| `hole_cards` | Your two cards, e.g. `("As", "Kd")` |
| `board` | Shared cards so far: 0, 3, 4 or 5 of them |
| `street` | `"preflop"`, `"flop"`, `"turn"` or `"river"` |
| `pot` | Chips in the pot |
| `to_call` | Chips you must add to call |
| `stacks` | Chips each seat has left behind |
| `bets` | Chips each seat has put in on this street |
| `active` | Seats still in the hand |
| `min_raise_to`, `max_raise_to` | The legal range for a raise, as a total bet |
| `legal` | The action numbers you may use right now |
| `history` | Every action in this hand, in order |
| `hand_no` | This hand’s number within the match |

### Your actions

| Return | Action |
| --- | --- |
| `0` | Fold |
| `1` | Check, or call the current bet |
| `2` | Raise half the pot |
| `3` | Raise the full pot |
| `4` | All-in |
| `("raise", amount)` | Raise to exactly `amount` chips in total this street |

It is a bet if nobody has bet yet on this street, and a raise if someone has; the engine treats both the same.

**How raise sizes work.** Say the pot is 10 and the player before you bets 5. The pot is now 15 and it costs you 5 to call.

- **Raise pot (`3`):** call the 5, then raise by the pot after your call (20). Your total bet is 25.
- **Raise half pot (`2`):** call the 5, then raise by 10. Your total bet is 15.
- **Minimum raise:** a raise must be at least as big as the last bet or raise, so here your total must be at least 10. A smaller amount is raised to the minimum.
- **Maximum raise:** your whole stack. A bigger amount becomes all-in.

Fixed sizes `0` to `4` keep things simple for RL, since a network only chooses between 5 options. Exact amounts are there for teams who want real no-limit betting.

## 2. The table

Every match is six bots at one table playing standard No-Limit Texas Hold’em, with two changes that keep it fair: stacks reset every hand, and every deal is replayed from every seat.

| Rule | Value |
| --- | --- |
| Players | 6 per table, seated in a random order at the start of every match. Empty seats are filled by house bots. |
| Blinds | Small blind 1 chip, big blind 2 chips, no ante |
| Stacks | Every bot starts **every hand** with 200 chips (100 big blinds), so one bad hand never knocks a bot out |
| Streets | Preflop, flop (3 cards), turn (1), river (1), with a betting round on each |
| Showdown | Best 5-card hand from your 2 cards and the 5 shared cards. Split pots and side pots follow the standard rules. |
| Deck | Shuffled from a secret seed that bots never see |
| Match | 100 deals played in 6 sessions, with every bot moved one seat along between sessions: 600 hands |
| Score | Chips won or lost over all 600 hands, counted in big blinds |

### Sessions: same cards, bots move seats

Think of a deal as a stage play. The cards dealt to each seat, the five shared cards, the button and the blinds are the stage; the bots are the actors.

- A match uses 100 deals, played in 6 sessions.
- The deals are identical in every session. Between sessions, every bot moves one seat along. After 6 sessions each bot has played every seat’s cards from that seat, including the best position: the button, which acts last.
- Each session starts a fresh process for every bot, so a bot can never remember a deal it has already seen.
- The seating order is random at the start of every match, so no bot sits next to the same opponent all season.

**Why?** In poker you can win just by being dealt better cards or sitting in a better seat. With equal cards and seats, a bot that wins with the same cards another bot lost with is winning on skill. A little luck remains, because the bots decide differently in each session; playing many hands averages it out.

## 3. How the engine runs a hand

The engine is a Python library. The same code runs on your laptop and on the competition servers, so a bot behaves identically in both places.

| Part | Job |
| --- | --- |
| Rules core | Knows poker: dealing, legal actions, pots, side pots and showdown. Built on [PokerKit](https://github.com/uoftcprg/pokerkit), an open-source poker library from the University of Toronto. |
| Dealer | Shuffles from a secret seed, runs each hand, asks the right bot for its move and applies it |
| Referee | Checks every answer, fixes illegal ones, enforces time limits and records strikes |
| Sandbox runner | Runs each bot in its own locked process: no internet, no files, 512 MB of memory, 1 CPU core |
| Recorder | Logs every action, so any hand can be replayed exactly |

Around the engine, a scheduler starts the rounds and the website shows the leaderboard and replays.

### One hand, step by step

1. **Setup.** Every bot gets 200 chips (100 big blinds), however the last hand went. The button moves one seat.
2. **Blinds.** The two seats after the button post 1 and 2 chips.
3. **Deal.** Each bot gets 2 private cards from a deck shuffled with a secret seed.
4. **Preflop betting.** Starting left of the big blind, the dealer calls `act(obs)` on each bot in turn. Betting continues until every bot still in has matched the bet or folded.
5. **Flop, turn, river.** 3, then 1, then 1 shared card, each followed by a betting round. The first bot still in after the button acts first.
6. **Showdown.** The best 5-card hands are compared, and the engine splits pots and side pots.
7. **Wrap-up.** Every bot gets `on_hand_end(result)`: who won, how many chips moved, and the cards shown at showdown.

If every bot but one folds, the hand ends early and that bot wins the pot without showing its cards. That is why bluffing works.

## 4. Rules of the arena

| Item | Rule |
| --- | --- |
| Language | Python 3.11 |
| Libraries | The standard library, NumPy and the league library (hand evaluator and odds tools). Nothing else is installed: no PyTorch, TensorFlow or Numba. |
| Hardware | 1 CPU core, 512 MB RAM, no GPU, no network, no file access |
| Time | `act()`: 100 ms per decision. `reset()`: 2 s. `on_hand_end()`: 20 ms. |
| Strikes | A late answer takes the fallback below and counts as a strike. The 6th strike in a match makes your bot fold every remaining hand of that match. |
| Submission | One `bot.py`, at most 1 MB. Trained weights go inside the

<!-- The pasted text ended here, mid-sentence. The rest of section 4 onward (the fallback for late answers, ladder, final, fair play) is still to be added. -->
