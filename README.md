# Ace of Algo

**Six seats. No humans. Every chip is played by code.**

A poker bot league for IIITDM Jabalpur. You write one Python file that plays six-player No-Limit Texas Hold’em. The league plays it against everyone else’s, round after round, and the best bot tops the leaderboard.

You don’t need to be good at poker. A bot can be a few simple rules, a careful calculation of the odds, or a neural network you trained yourself.

![The home page: “Teach a machine to bluff”, next to a 3D poker table where house bots play a hand](docs/site.jpg)

## Start here

You need Python 3.11 or newer. NumPy is installed with the library.

```
pip install aceofalgo
aceofalgo new my_bot.py                 # writes a bot that already works
aceofalgo play my_bot.py --hands 5      # watch it play
aceofalgo validate my_bot.py            # the check it gets when you upload it
```

If your terminal cannot find `aceofalgo`, write `python -m aceofalgo` instead.

When `validate` says PASSED, sign in on the league website and upload the file.

## The game

- **Table.** Six bots, blinds of 1 and 2 chips. Everyone starts every hand with 200 chips, so one bad hand never knocks a bot out.
- **Match.** 600 hands. The same 100 deals are played six times and the bots move one seat each time, so every bot gets the same cards from the same seats. So a lucky deal helps nobody.
- **Ladder.** While the league is running, a round starts every 15 minutes. Finishing above a stronger bot earns more rating points.
- **Limits.** 100 ms per decision, 1 MB per file, and no internet or files. Only NumPy and this library are available besides Python’s own maths and data modules.

## Your bot

A bot is a class named `Bot` with three methods. This one passes the upload check:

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

`act` returns what to do:

| Return | Action |
| --- | --- |
| `0` | Fold |
| `1` | Check or call |
| `2` | Raise half the pot |
| `3` | Raise the full pot |
| `4` | All-in |
| `("raise", 25)` | Raise to exactly 25 chips |

`obs` holds everything your bot can see:

| You want to know | Look at |
| --- | --- |
| Your cards and the shared cards | `hole_cards`, `board`, `street` |
| What it costs and what you can win | `to_call`, `pot`, `big_blind` |
| Who is still in, and with how much | `active`, `stacks`, `bets` |
| Where you sit | `seat`, `button` |
| What you may do | `legal`, `min_raise_to`, `max_raise_to` |
| What has happened | `history`, `hand_no` |

## Make it better

| Command | What it does |
| --- | --- |
| `aceofalgo play my_bot.py --vs shark maniac` | Prints every hand, so you can see where it loses chips |
| `aceofalgo eval my_bot.py --matches 5` | Plays full matches and measures the result |
| `aceofalgo eval my_bot.py --vs old_bot.py` | Tests your new version against your old one |
| `aceofalgo pack weights.npz --into my_bot.py` | Puts a trained network inside your bot file |

Five house bots come with the library, from weakest to strongest: `random`, `station`, `rock`, `maniac` and `shark`. Beat `random` first, then work your way up to `shark`.

[`examples/`](examples) has the starter bot and a neural network bot. The website’s Learn section goes from the rules of poker to training a network by self-play.

## Full rules

[PROBLEM_STATEMENT.md](PROBLEM_STATEMENT.md) has everything: raise sizes, time limits, strikes, uploads, how ratings work and fair play.

## Licence

[MIT](LICENSE) © 2026 Jaimin Kundal. Running the league yourself? See [deploy/SETUP.md](deploy/SETUP.md).
