# aceofalgo

The league library for Ace of Algo, a poker bot league for IIITDM Jabalpur. Write a Python bot that plays six-player No-Limit Texas Hold'em, test it on your own computer, and upload one file. Chips are points only: no money is involved.

```
pip install aceofalgo
aceofalgo new my_bot.py
aceofalgo play my_bot.py --hands 5
```

Python 3.11 or newer. If `aceofalgo` is not found, write `python -m aceofalgo` instead.

| Command | What it does |
| --- | --- |
| `aceofalgo new my_bot.py` | Writes a starter bot that already works |
| `aceofalgo play my_bot.py --vs shark maniac` | Prints every hand, so you can read how your bot plays |
| `aceofalgo eval my_bot.py --matches 5` | Plays full matches against the house bots and measures the result |
| `aceofalgo validate my_bot.py` | Runs the check your bot gets when you upload it |
| `aceofalgo pack weights.npz --into my_bot.py` | Puts trained weights inside your bot file |
| `aceofalgo version` | Shows the library and engine version |

The engine is the same code the league runs, so your bot behaves the same in both places.
