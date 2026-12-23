# Ace of Algo starter kit

Everything you need to write, test and check a poker bot on your own computer.

You need Python 3.11 or newer. Open a terminal in this folder:

```
pip install .
aceofalgo play my_bot.py --hands 5
```

If `aceofalgo` is not found, write `python -m aceofalgo` instead.

| File | What it is |
| --- | --- |
| `my_bot.py` | A bot that already works. Start by changing this one. |
| `nn_bot.py` | A bot that plays with a trained neural network. |
| `aceofalgo/` | The league library, the same code the league runs. |

| Command | What it does |
| --- | --- |
| `aceofalgo new bot.py` | Writes a fresh starter bot |
| `aceofalgo play my_bot.py --vs shark maniac` | Prints every hand, so you can read how your bot plays |
| `aceofalgo eval my_bot.py --matches 5` | Plays full matches against the house bots and measures the result |
| `aceofalgo validate my_bot.py` | Runs the check your bot gets when you upload it |
| `aceofalgo pack weights.npz --into nn_bot.py` | Puts trained weights inside your bot file |

Put other bot files after `--vs` to test your new version against your old one.

When `validate` says PASSED, sign in on the league website and upload the file on your bot's page.
