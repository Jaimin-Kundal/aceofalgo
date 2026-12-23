"""The code in the lessons and on the landing page must run with the league library."""

import ast
import pathlib
import re

import pytest

import aceofalgo

ROOT = pathlib.Path(__file__).parent.parent
FILES = [*sorted((ROOT / "web/content/learn").glob("*.mdx")), ROOT / "web/features/landing/content.ts"]


def blocks(path):
    text = path.read_text()
    return re.findall(r"```python\n(.*?)```", text, re.S) if path.suffix == ".mdx" else re.findall(r"code: `(.*?)`", text, re.S)


@pytest.mark.parametrize("path", FILES, ids=lambda p: p.stem)
def test_code_can_be_read_and_uses_real_names(path):
    for code in blocks(path):
        for node in ast.walk(ast.parse(code)):
            if isinstance(node, ast.ImportFrom):
                assert node.module != "league"
                if node.module == "aceofalgo":
                    assert all(hasattr(aceofalgo, a.name) for a in node.names), code
            # A few fields every reader copies.
            if isinstance(node, ast.Attribute) and isinstance(node.value, ast.Name):
                fields = {"obs": aceofalgo.Obs, "result": aceofalgo.Result, "a": aceofalgo.Action}.get(node.value.id)
                assert fields is None or node.attr in fields._fields, node.attr


def lesson(name, start):
    return next(b for b in blocks(ROOT / f"web/content/learn/{name}.mdx") if start in b)


def test_the_first_bot_beats_the_bots_it_says_it_beats(tmp_path):
    file = tmp_path / "bot.py"
    file.write_text(lesson("your-first-bot", "def preflop_score"))
    others = [aceofalgo.house_entry(s) for s in ("random", "station", "random", "station", "random")]
    r = aceofalgo.play_match([aceofalgo.file_entry(file), *others], seed=1)
    assert sum(r["bbBySession"][0]) > 0 and r["reports"][0]["strikes"] == 0


def test_the_hand_written_equity_agrees_with_the_library():
    space = {}
    exec(lesson("odds-and-monte-carlo", "def equity"), space)   # noqa: S102 - our own lesson
    spot = (("As", "Kd"), ("Ah", "7c", "2d"), 2)
    assert abs(space["equity"](*spot, samples=3000) - aceofalgo.equity(*spot, samples=3000)) < 0.05


def test_the_opponent_notes_work():
    space = {}
    exec(lesson("reading-opponents", "class Bot"), space)       # noqa: S102
    bot = space["Bot"]()
    bot.reset(0, None, 0)
    h = aceofalgo.Hand(aceofalgo.make_deals(__import__("random").Random(1), 1)[0])
    while not h.done:
        h.act(3 if h.street == "preflop" and 3 in h.legal() else 1)
    bot.on_hand_end(h.result_for(0))
    assert sum(bot.raises) > 0 and bot.hands == [1] * 6
