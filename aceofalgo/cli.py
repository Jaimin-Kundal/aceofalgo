"""The `aceofalgo` command."""

import argparse
import collections
import math
import pathlib
import statistics
import sys

from . import __version__
from .check import check_source
from .constants import ACT_MS, DEALS, SESSIONS
from .house import HOUSE
from .match import file_entry, house_entry, play_match, sandbox_entry
from .sandbox import SandboxError
from .sandbox.wire import engine_hash
from .weights import embed

LINEUP = ["shark", "maniac", "rock", "station", "random"]
STARTER = pathlib.Path(__file__).with_name("starter_bot.py")


def _opponents(names):
    """Five opponents. A shorter list is repeated; "house" means all five house bots."""
    names = LINEUP if not names or names == ["house"] else names
    out = []
    for i in range(5):
        n = names[i % len(names)]
        out.append(house_entry(n, name=n.capitalize()) if n in HOUSE else file_entry(n, pathlib.Path(n).stem))
    return out


def _say_hand(hand, no, names):
    print(f"\nHand {no}, {names[hand.deal.button]} has the button")
    for seat, cards in enumerate(hand.deal.hole_cards):
        print(f"  Seat {seat} {names[seat]:<16} {' '.join(cards)}")
    street = None
    for a in hand.actions:
        if a.street != street:
            street = a.street
            shown = hand.board[:{"preflop": 0, "flop": 3, "turn": 4, "river": 5}[street]]
            print(f"  {street.capitalize()}{': ' + ' '.join(shown) if shown else ''}")
        said = {"post": f"posts {a.amount}", "fold": "folds", "check": "checks", "call": f"calls to {a.amount}",
                "raise": f"raises to {a.amount}", "allin": f"is all-in for {a.amount}"}[a.kind]
        print(f"    {names[a.seat]} {said}")
    for seat, won, words in hand.result:
        print(f"  {names[seat]} wins {won}{' with ' + words if words else ''}")


def _trouble(report):
    for e in report["errors"]:
        print(f"  Hand {e['hand']}: {e['error']}")


def cmd_new(a):
    path = pathlib.Path(a.path)
    if path.exists():
        sys.exit(f"{path} already exists, so nothing was written.")
    path.write_text(STARTER.read_text(encoding="utf-8"), encoding="utf-8")
    print(f"Wrote {path}. Try: aceofalgo play {path}")


def cmd_play(a):
    me = file_entry(a.bot, "You")
    r = play_match([me, *_opponents(a.vs)], deals=a.hands, sessions=1, seed=a.seed, on_hand=_say_hand)
    print(f"\nBig blinds won over {a.hands} hands:")
    for name, bb in sorted(zip(r["names"], r["bb"]), key=lambda x: -x[1]):
        print(f"  {name:<16} {bb:+.1f}")
    _trouble(me.report())


def cmd_eval(a):
    totals, places, strikes, slowest, first = collections.defaultdict(list), [], 0, 0.0, None
    for i in range(a.matches):
        entries = [file_entry(a.bot, "You"), *_opponents(a.vs)]
        r = play_match(entries, seed=None if a.seed is None else a.seed + i)
        for j, v in enumerate(r["bbPer100"]):
            totals[j].append(v)
        names, rep = r["names"], r["reports"][0]
        places.append(r["places"][0])
        strikes, slowest = strikes + rep["strikes"], max(slowest, rep["slowestMs"])
        first = first or (rep if rep["errors"] else None)
        print(f"Match {i + 1}: place {places[-1]}, {r['bbPer100'][0]:+.1f} bb/100")
    print(f"\nAverage over {a.matches} matches ({a.matches * DEALS * SESSIONS} hands), in bb/100:")
    for j in sorted(totals, key=lambda j: -statistics.mean(totals[j])):
        print(f"  {names[j]:<16} {statistics.mean(totals[j]):+.1f}")
    if a.matches > 1:
        print(f"Your result is right to within about {2 * statistics.stdev(totals[0]) / math.sqrt(a.matches):.0f} bb/100.")
    print(f"Average place {statistics.mean(places):.1f}. Slowest decision {slowest:.0f} ms of {ACT_MS}. Strikes {strikes}.")
    if first:
        _trouble(first)


def validate(source, backend="process"):
    """Everything the league checks on upload. Returns {ok, problems, strikes, slowestMs, bbPer100}."""
    problems = [{"line": line, "text": text} for line, text in check_source(source)]
    if problems:
        return {"ok": False, "problems": problems[:20]}
    me = sandbox_entry(source, "You", backend)
    r = play_match([me, *(house_entry(s) for s in LINEUP)])
    rep = r["reports"][0]
    problems = [{"line": 0, "text": f"Hand {e['hand']}: {e['error']}"} for e in rep["errors"]]
    if me.out:
        problems.insert(0, {"line": 0, "text": f"too many strikes: {rep['strikes']} in {rep['decisions']} decisions, "
                                                f"so the bot was folded from hand {me.out_at} on"})
    # One bad session on a busy machine is forgiven; a bot that keeps failing is not.
    ok = not me.out and me.lost < 2
    return {"ok": ok, "problems": problems, "strikes": rep["strikes"], "slowestMs": rep["slowestMs"],
            "bbPer100": round(r["bbPer100"][0], 1)}


def cmd_validate(a):
    r = validate(pathlib.Path(a.bot).read_text(encoding="utf-8"), "docker" if a.docker else "process")
    for p in r["problems"]:
        print(f"  {'Line ' + str(p['line']) + ': ' if p['line'] else ''}{p['text']}")
    if not r["ok"]:
        sys.exit("NOT READY: fix the problems above and run this again.")
    print(f"PASSED: a full match with {r['strikes']} strikes. Slowest decision {r['slowestMs']:.0f} ms of {ACT_MS}.")
    if r["slowestMs"] > ACT_MS / 2:
        print("That is close to the limit. The league's computer may be slower than yours.")


def cmd_pack(a):
    size = embed(a.weights, a.into, a.dtype)
    print(f"Packed {a.weights} into {a.into}. The file is now {size / 1024:.0f} KB of 1024.")


def cmd_version(a):
    print(f"aceofalgo {__version__}, engine {engine_hash()}")


def main(argv=None):
    p = argparse.ArgumentParser(prog="aceofalgo", description="Write, test and check a poker bot for Ace of Algo.")
    sub = p.add_subparsers(required=True, metavar="command")

    def add(name, fn, text, bot=True):
        c = sub.add_parser(name, help=text, description=text)
        c.set_defaults(fn=fn)
        if bot:
            c.add_argument("bot", help="your bot file")
        return c

    versus = "opponents: random, station, rock, maniac, shark or other bot files (default: all five house bots)"
    add("new", cmd_new, "write a starter bot", bot=False).add_argument("path", nargs="?", default="bot.py")
    c = add("play", cmd_play, "watch your bot play, hand by hand")
    c.add_argument("--vs", nargs="+", help=versus)
    c.add_argument("--hands", type=int, default=20)
    c.add_argument("--seed", type=int, help="the same number deals the same cards")
    c = add("eval", cmd_eval, "measure your bot over full matches")
    c.add_argument("--vs", nargs="+", help=versus)
    c.add_argument("--matches", type=int, default=5)
    c.add_argument("--seed", type=int)
    c = add("validate", cmd_validate, "run the league's upload check")
    c.add_argument("--docker", action="store_true", help="use the league's Docker sandbox")
    c = add("pack", cmd_pack, "put trained weights inside your bot file", bot=False)
    c.add_argument("weights", help="a .npz, .pt or .pth file")
    c.add_argument("--into", required=True, metavar="BOT")
    c.add_argument("--dtype", choices=["float16", "float32", "int8"], default="float16")
    add("version", cmd_version, "show the library and engine version", bot=False)

    a = p.parse_args(argv)
    try:
        a.fn(a)
    except (OSError, ValueError, TypeError, SyntaxError, ImportError, SandboxError) as e:
        sys.exit(f"{type(e).__name__}: {e}")


if __name__ == "__main__":
    main()
