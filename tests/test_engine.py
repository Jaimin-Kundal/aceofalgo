"""The Python rules against hand-made cases and against every hand the website's engine recorded."""

import json
import pathlib
import random
import re

import numpy as np
import pytest

from aceofalgo import constants as C
from aceofalgo.cards import DECK, equity, evaluate, score_indices, score_many
from aceofalgo.engine import Deal, Hand, make_deals
from aceofalgo.match import encode

WEB = pathlib.Path(__file__).parent.parent / "web"
FILES = sorted((pathlib.Path(__file__).parent / "hands").glob("*.json"))
KINDS = {"f": 0, "x": 1, "c": 1, "a": 4}


def pairs(text):
    return tuple(text[i:i + 2] for i in range(0, len(text), 2))


@pytest.mark.parametrize("path", FILES, ids=lambda p: p.stem)
def test_replays_the_websites_hands(path):
    """Same cards and answers in, same bets, streets, winners and hand names out."""
    for compact in json.loads(path.read_text()):
        session, no, button, holes, board, actions, _ = compact
        holes = pairs(holes)
        full = pairs(board) + tuple(c for c in DECK if c not in board and c not in holes)
        hand = Hand(Deal(button, tuple(zip(holes[::2], holes[1::2])), full[:5]))
        for token in actions.replace("|", " ").split()[2:]:
            seat, kind, amount = int(token[0]), token[1], int(token[2:])
            assert hand.to_act == seat
            hand.act(("raise", amount) if kind == "r" else KINDS[kind])
        assert hand.done
        assert encode(hand, session, no) == compact


def test_sample_files_exist():
    assert len(FILES) > 20


def test_numbers_match_the_website():
    config = (WEB / "config/event.ts").read_text()
    for key, value in {"seats": C.SEATS, "smallBlind": C.SMALL_BLIND, "bigBlind": C.BIG_BLIND, "startingStack": C.STACK,
                       "dealsPerMatch": C.DEALS, "sessionsPerMatch": C.SESSIONS, "actMs": C.ACT_MS, "resetMs": C.RESET_MS,
                       "onHandEndMs": C.ON_HAND_END_MS, "strikePercent": C.STRIKE_PERCENT, "strikeAfter": C.STRIKE_AFTER, "maxFileMb": C.MAX_BYTES // 2**20}.items():
        assert re.search(rf"\b{key}: {value},", config), key


def test_random_play_never_breaks():
    rng = random.Random(5)
    answers = [0, 1, 2, 3, 4, ("raise", 0), ("raise", 7.9), ("raise", 10**9), ("raise", -5)]
    for deal in make_deals(rng, 3000):
        hand, turns = Hand(deal), 0
        while not hand.done:
            obs = hand.observe()
            assert 0 <= obs.to_call <= obs.stacks[obs.seat] and obs.min_raise_to <= obs.max_raise_to
            assert sum(obs.stacks) + obs.pot == C.SEATS * C.STACK
            hand.act(rng.choice(answers))
            turns += 1
            assert turns < 300
        assert sum(hand.net()) == 0 and min(hand.net()) >= -C.STACK


def test_raise_sizes_from_the_rules():
    """Pot 10, a bet of 5: half pot is 15, pot is 25, the minimum is 10."""
    def spot():
        h = Hand(make_deals(random.Random(1), 1)[0])
        for a in (("raise", 5), 0, 0, 0, 1, 0):
            if not h.done and h.street == "preflop":
                h.act(a)
        return h
    h = spot()
    assert h.street == "flop"
    h.contrib = [c * 10 // h.pot for c in h.contrib]
    h.contrib[h.to_act] += 10 - sum(h.contrib)
    h.act(("raise", 5))
    obs = h.observe()
    assert (obs.pot, obs.to_call, obs.min_raise_to) == (15, 5, 10)
    assert h._resolve(2) == ("raise", 15)
    assert h._resolve(3) == ("raise", 25)
    assert h._resolve(("raise", 6)) == ("raise", 10)
    assert h._resolve(("raise", 9999))[0] == "allin"


def test_a_short_all_in_does_not_reopen_the_raise():
    h = Hand(Deal(0, tuple(zip(DECK[:6], DECK[6:12])), DECK[12:17]))
    h.stacks[4] = 25
    h.act(("raise", 20))        # seat 3
    h.act(4)                    # seat 4, all-in for 25: less than a full raise
    for _ in range(4):
        h.act(0)
    obs = h.observe()
    assert obs.seat == 3 and obs.to_call == 5
    assert obs.legal == (0, 1)
    assert h._resolve(4)[0] == "call"


def test_hand_ranks():
    order = ["Ah Kd 9s 7c 4d 3h 2s", "Ah Ad 9s 7c 4d 3h 2s", "Ah Ad 9s 9c 4d 3h 2s", "Ah Ad As 9c 4d 3h 2s", "Ah 2d 3s 4c 5d 9h 9s",
             "Ah Kh 9h 7h 4h 3d 2s", "2h 2d 2s 3c 3d 9h Ks", "2h 2d 2s 2c 3d 9h Ks", "Ah 2h 3h 4h 5h 9d Ks", "Ah Kh Qh Jh Th 9d 2s"]
    scores = [evaluate(t.split()) for t in order]
    assert scores == sorted(scores) and len(set(scores)) == len(scores)


def test_many_hands_at_once_score_the_same():
    rng = random.Random(3)
    hands = [rng.sample(range(52), 7) for _ in range(40_000)]
    # Random hands rarely hold quads or straight flushes, so add small decks that do.
    small = [c for c in range(52) if c >> 2 in (3, 4, 5, 6, 7) and c & 3 < 3]
    hands += [rng.sample(small, 7) for _ in range(20_000)]
    quads = [c for c in range(52) if c >> 2 in (0, 5, 12)]
    hands += [rng.sample(quads, 7) for _ in range(5_000)]
    many = score_many(np.array(hands))
    assert many.tolist() == [score_indices(h) for h in hands]
    assert set((many >> 20).tolist()) == set(range(9))


def test_equity_matches_known_odds():
    rng = np.random.default_rng(1)
    assert equity(["As", "Ah"], [], 1, 60_000, rng) == pytest.approx(0.852, abs=0.008)
    assert equity(["As", "Ah"], [], 5, 60_000, rng) == pytest.approx(0.492, abs=0.01)
    assert equity(["7s", "2h"], [], 1, 60_000, rng) == pytest.approx(0.346, abs=0.008)
    assert equity(["As", "Ks"], ["Qs", "Js", "Ts"], 3, 500, rng) == 1
    assert equity(["2c", "3d"], ["As", "Ks", "Qs", "Js", "Ts"], 2, 500, rng) == pytest.approx(1 / 3)
