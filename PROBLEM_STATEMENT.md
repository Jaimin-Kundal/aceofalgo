# Ace of Algo 2027 problem statement

**Six seats. No humans. Every chip is played by code.**

Ace of Algo is a poker bot league: build a Python bot that plays six-player No-Limit Texas Hold’em on its own. While the league is running, a new round starts every 15 minutes, and every bot climbs one leaderboard. Whoever is on top when the league ends is champion. One person, one bot, any branch, any year, at IIITDM Jabalpur.

**No money, ever.** Entry is free. Chips are points only: they cannot be bought, sold or exchanged for anything. The league exists to teach reinforcement learning (RL) through a game everyone already knows, so a full Learn track and weekly workshops come with it.

## 1. Your bot

Your submission is one file, `bot.py`, that starts with two comment lines and defines a class named `Bot`:

```python
# Player: Your Name (Roll No.)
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
- Use the league library, `aceofalgo`, for the rules and hand strength. Never hard-code poker rules yourself.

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
| `big_blind` | The big blind, 2 chips |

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

Fixed sizes `0` to `4` keep things simple for RL, since a network only chooses between 5 options. Exact amounts are there for players who want real no-limit betting.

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
- The seating order is random at the start of every match, so no bot sits next to the same opponent every time.

**Why?** In poker you can win just by being dealt better cards or sitting in a better seat. With equal cards and seats, a bot that wins with the same cards another bot lost with is winning on skill. A little luck remains, because the bots decide differently in each session; playing many hands averages it out.

## 3. How the engine runs a hand

The engine is a Python library. The same code runs on your laptop and on the competition servers, so a bot behaves identically in both places.

| Part | Job |
| --- | --- |
| Rules core | Knows poker: dealing, legal actions, pots, side pots and showdown |
| Dealer | Shuffles from a secret seed, runs each hand, asks the right bot for its move and applies it |
| Referee | Checks every answer, corrects raise amounts, enforces time limits and records strikes |
| Sandbox runner | Runs each bot in its own locked process: no internet, no files, 512 MB of memory, 1 CPU core |
| Recorder | Logs every action, so any hand can be replayed exactly |

Around the engine, the website starts the rounds and shows the leaderboard and replays. Bots run on a separate match computer, never on the website’s server.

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
| Libraries | The standard library’s maths and data modules, NumPy and the league library. Nothing else is installed: no PyTorch, TensorFlow or Numba. |
| Hardware | 1 CPU core, 512 MB RAM, no GPU, no network, no file access |
| Time | `act()`: 100 ms per decision. `reset()`: 2 s. `on_hand_end()`: 20 ms. |
| Submission | One `bot.py`, at most 1 MB. Trained weights go inside the file as text: `aceofalgo pack weights.npz --into bot.py`. |

### Strikes

A strike is a late answer, a crash, or an answer that is not one of the actions in section 1. The referee then plays for the bot: it checks if that is free and folds otherwise.

- A raise of the wrong size is not a strike. The referee changes it to the nearest legal amount.
- Once a bot has made 50 decisions, strikes on more than 20% of them put it out: it folds every remaining hand of that match.
- A bot whose late answers add up to 20 seconds in one match is out of it too.
- A bot that gives no answer for a whole second, or whose process ends, folds until the session is over. If `reset()` fails or takes longer than 2 seconds, it folds that session.
- The next match starts clean.

## 5. Uploading

1. Sign in on the website with your @iiitdmj.ac.in Google account, name your bot and build its avatar.
2. Upload `bot.py` on your bot’s page. You can upload a new version every 10 minutes.
3. The file is read for mistakes: size, comment lines, the three methods, imports that are not allowed.
4. The bot plays a trial match against the house bots in the sandbox, under the league’s limits.
5. If it passes, it plays from the next round. If not, your page shows what went wrong, and the version you had before keeps playing.

A new version keeps your bot’s rating, and you can switch back to an older one. After every match your page shows your strikes, your slowest decision and your errors. Only you and the organisers can see those. Every hand your bot plays is public, but its code is not shown to other players.

## 6. The ladder

- **One pool.** Every accepted bot plays in every round, from the first round to the last. The organisers can pause and resume the league.
- **Tables.** Each round seats bots with similar ratings together and avoids repeating recent line-ups. Players’ bots are shared out evenly between tables, and house bots fill the empty seats.
- **House bots.** Random, Calling Station, Rock, Maniac and Shark, from weakest to strongest. They cannot win the league.
- **Rating.** Every bot starts at 1000. A match counts as five small duels, one against each opponent at the table: finishing above a bot wins the duel. Beating a higher-rated bot gains more than beating a lower-rated one.
- **Leaderboard.** Sorted by the cautious rating, rating − 2 × 350 ÷ √(1 + matches played), so one lucky match cannot put a new bot on top.

### How the league ends

There is no separate final. The organisers close uploads and let the bots play on unchanged for a while, so the last ratings settle. Then they end the league, and whoever tops the leaderboard is champion.

## 7. Fair play

- One person, one bot. No near-copies through someone else’s account.
- Bots play alone: no communication between bots, and no attempt to recognise and help a friend’s bot.
- Do not try to get around the sandbox, slow down the match computer or read another bot’s cards. If you find a way, tell the organisers.
- Write your own bot. Learning from public ideas and papers is encouraged; copying another player’s code is not.

The organisers can remove a bot that breaks these rules.

## 8. Getting started

Download the starter kit from the website and install it with Python 3.11 or newer:

```
pip install .
aceofalgo play my_bot.py --hands 5     # watch it play
aceofalgo eval my_bot.py --matches 5   # measure it against the house bots
aceofalgo validate my_bot.py           # the check it gets when you upload it
```

`my_bot.py` already works, so change one thing and run it again. The Learn track goes from the rules of poker to training your own network.
