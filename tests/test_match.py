"""Matches, the referee, upload checks, weights and the command line."""

import pathlib
import subprocess
import sys

import numpy as np
import pytest

from aceofalgo import house_entry, pack_weights, play_match, unpack_weights
from aceofalgo.check import check_source
from aceofalgo.cli import main
from aceofalgo.engine import is_answer
from aceofalgo.match import Entry, InProcess

ROOT = pathlib.Path(__file__).parent.parent
HEAD = "# Player: A\n# Bot: B\n"
GOOD = HEAD + "class Bot:\n def reset(self, seat, config, seed): pass\n def act(self, obs): return 1\n def on_hand_end(self, result): pass\n"


class Quiet:
    def reset(self, seat, config, seed):
        pass

    def act(self, obs):
        return 1

    def on_hand_end(self, result):
        pass


def table(cls):
    return [Entry("me", lambda: InProcess(cls)), *(house_entry("station") for _ in range(5))]


def test_equal_bots_break_even():
    """Every bot plays every seat's cards, so six bots that play alike finish level."""
    r = play_match([house_entry("station") for _ in range(6)], deals=30)
    assert r["bb"] == [0] * 6 and r["places"] == [1] * 6


def test_match_totals_add_up():
    r = play_match([house_entry(s) for s in ("random", "rock", "maniac", "shark", "station", "shark")], deals=20, seed=4)
    assert len(r["hands"]) == 120 and [h[1] for h in r["hands"]] == list(range(1, 121))
    assert sum(r["bb"]) == 0
    first, second = ([(h[2], h[3]) for h in r["hands"] if h[0] == s] for s in (1, 2))
    assert first == second


def test_every_session_gets_a_new_bot_in_the_next_seat():
    seats = []

    class Watch(Quiet):
        def reset(self, seat, config, seed):
            assert not hasattr(self, "used")
            self.used = True
            seats.append(seat)
    play_match(table(Watch), deals=2)
    assert seats == [0, 1, 2, 3, 4, 5]


def test_obs_never_shows_other_cards():
    seen = []

    class Peek(Quiet):
        def act(self, obs):
            seen.append(obs)
            return 1

        def on_hand_end(self, result):
            for seat, cards in enumerate(result.shown):
                folded = any(a.seat == seat and a.kind == "fold" for a in result.history)
                assert (cards is None) == (folded or len(result.winners) == 0)
    r = play_match(table(Peek), deals=10, seed=2)
    assert not r["reports"][0]["errors"]
    for obs in seen:
        assert len(obs.hole_cards) == 2 and "cards" not in " ".join(obs._fields).replace("hole_cards", "")


def crash_every(n):
    class Crash(Quiet):
        turns = 0

        def act(self, obs):
            Crash.turns += 1
            if Crash.turns % n == 0:
                raise RuntimeError("oops")
            return 1
    return Crash


def test_too_many_strikes_fold_the_rest():
    rep = play_match(table(crash_every(1)), deals=30)["reports"][0]
    assert rep["strikes"] == rep["decisions"] == 50 and rep["outAt"] and "oops" in rep["errors"][0]["error"]


def test_a_few_strikes_are_forgiven():
    """One strike in six decisions is under the 20% limit, however long the match."""
    rep = play_match(table(crash_every(6)), deals=60)["reports"][0]
    assert rep["strikes"] > 50 and rep["outAt"] is None
    assert play_match(table(crash_every(4)), deals=60)["reports"][0]["outAt"]


def test_waiting_too_long_in_total_is_out():
    e = Entry("me", None)
    e.decisions = 1000
    for i in range(23):
        e.strike(i, "late", 900)
    assert e.out_at == 22


def test_a_failed_reset_folds_the_session():
    class Bad(Quiet):
        def reset(self, seat, config, seed):
            raise ValueError("no weights")
    rep = play_match(table(Bad), deals=2)["reports"][0]
    assert rep["strikes"] == rep["lostSessions"] == 6 and "no weights" in rep["errors"][0]["error"]


@pytest.mark.parametrize("answer,ok", [(0, True), (4, True), (5, False), (-1, False), (True, False), (None, False), (1.0, False),
                                       (("raise", 10), True), (["raise", 9.5], True), (("raise", float("nan")), False),
                                       (("raise", "9"), False), (("bet", 5), False), ("raise", False)])
def test_answers(answer, ok):
    assert is_answer(answer) is ok


def test_check_accepts_the_examples():
    for name in ("my_bot.py", "nn_bot.py"):
        assert check_source((ROOT / "examples" / name).read_text()) == []
    assert (ROOT / "examples/my_bot.py").read_text() == (ROOT / "aceofalgo/starter_bot.py").read_text()


@pytest.mark.parametrize("source,words", [
    (GOOD.replace("# Player: A\n", ""), "# Player:"),
    (GOOD + "import os\n", "import os"),
    (GOOD + "import torch\n", "PyTorch"),
    (GOOD + "from subprocess import run\n", "subprocess"),
    (GOOD + "from . import x\n", "import ."),
    (GOOD + "open('x')\n", "open()"),
    (GOOD + "().__class__.__subclasses__()\n", "__subclasses__"),
    (GOOD.replace("class Bot", "class Robot"), "named Bot"),
    (GOOD.replace("def act", "def play"), "named act"),
    (GOOD.replace("act(self, obs)", "act(self, obs, more)"), "too many"),
    (HEAD + "def broken(:\n", "cannot read"),
    (GOOD + "#" * 1024 * 1024, "1 MB"),
])
def test_check_explains(source, words):
    assert any(words in text for _, text in check_source(source))


def test_check_accepts_a_plain_bot():
    assert check_source(GOOD) == []


@pytest.mark.parametrize("dtype,error", [("float32", 1e-7), ("float16", 1e-3), ("int8", 1.5e-2)])
def test_weights_round_trip(dtype, error):
    w = {"a": np.random.default_rng(0).normal(size=(20, 8)).astype("float32"), "zero": np.zeros(3, "float32")}
    text = pack_weights(w, dtype)
    assert '"' not in text and "\\" not in text
    back = unpack_weights(text)
    assert set(back) == set(w) and back["a"].dtype == np.float32
    assert np.abs(back["a"] - w["a"]).max() < error * 2 and not back["zero"].any()


def test_pack_builds_a_working_network_bot(tmp_path):
    rng = np.random.default_rng(1)
    np.savez(tmp_path / "w.npz", w1=rng.normal(size=(64, 10)), b1=np.zeros(64), w2=rng.normal(size=(5, 64)), b2=np.zeros(5))
    bot = tmp_path / "bot.py"
    bot.write_text((ROOT / "examples/nn_bot.py").read_text())
    main(["pack", str(tmp_path / "w.npz"), "--into", str(bot)])
    main(["validate", str(bot)])


def test_new_play_and_eval(tmp_path, capsys):
    bot = tmp_path / "bot.py"
    main(["new", str(bot)])
    with pytest.raises(SystemExit):
        main(["new", str(bot)])
    main(["play", str(bot), "--hands", "3", "--vs", "shark", str(bot)])
    main(["eval", str(bot), "--matches", "1"])
    out = capsys.readouterr().out
    assert "Hand 3" in out and "bb/100" in out and "Strikes 0" in out


def test_runs_as_a_module():
    out = subprocess.run([sys.executable, "-m", "aceofalgo", "version"], capture_output=True, text=True, cwd=ROOT, check=True)
    assert "engine" in out.stdout
