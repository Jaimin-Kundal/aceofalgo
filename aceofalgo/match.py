"""A match: the same deals in every session, every bot moving one seat along in between."""

import random
import secrets
import time
from concurrent.futures import ThreadPoolExecutor

from .constants import (ACT_MS, BIG_BLIND, DEALS, LATE_TOTAL_MS, ON_HAND_END_MS, RESET_MS, SEATS, SESSIONS, STRIKE_AFTER,
                        STRIKE_PERCENT)
from .engine import STREETS, Config, Hand, is_answer, make_deals
from .house import HOUSE
from .loader import load_file
from .sandbox import SandboxedBot

_LETTER = {"post": "p", "fold": "f", "check": "x", "call": "c", "raise": "r", "allin": "a"}
KEEP_ERRORS = 8


class InProcess:
    """A bot running inside this program: fast, with no protection. `limits=False` for house bots."""

    alive = True

    def __init__(self, factory, limits=True):
        self.factory, self.limits = factory, limits

    def _timed(self, fn, *args):
        start = time.perf_counter()
        out = error = None
        try:
            out = fn(*args)
        except Exception as e:  # noqa: BLE001
            error = f"{type(e).__name__}: {e}"
        return out, (time.perf_counter() - start) * 1000, error

    def start(self, seat, config, seed):
        def go():
            self.bot = self.factory()
            self.bot.reset(seat, config, seed)
        _, ms, error = self._timed(go)
        return ms, error

    def act(self, obs):
        return self._timed(self.bot.act, obs)

    def hand_end(self, result):
        _, ms, error = self._timed(self.bot.on_hand_end, result)
        return ms, error

    def stop(self):
        pass


class Entry:
    """A bot at the table, with everything the referee writes down about it."""

    def __init__(self, name, make):
        self.name, self.make = name, make
        self.runner, self.playing = None, False
        self.decisions, self.strikes, self.slowest, self.late_ms, self.errors = 0, 0, 0.0, 0.0, []
        self.lost = 0           # sessions folded because reset failed or the process stopped
        self.out_at = None      # the hand from which it folds the rest of the match

    def strike(self, hand_no, why, late_ms=0.0):
        self.strikes += 1
        self.late_ms += late_ms
        if len(self.errors) < KEEP_ERRORS:
            self.errors.append({"hand": hand_no, "error": why})
        too_many = self.decisions >= STRIKE_AFTER and self.strikes * 100 > self.decisions * STRIKE_PERCENT
        if self.out_at is None and (too_many or self.late_ms > LATE_TOTAL_MS):
            self.out_at = hand_no

    def stopped(self):
        """The bot's process is gone or never got ready: it folds until the session ends."""
        self.playing = False
        self.lost += 1

    @property
    def out(self):
        return self.out_at is not None

    def report(self):
        return {"decisions": self.decisions, "strikes": self.strikes, "slowestMs": round(self.slowest, 1),
                "lostSessions": self.lost, "outAt": self.out_at, "errors": self.errors}


def house_entry(style, params=None, name=None):
    cls = HOUSE[style]
    return Entry(name or style, lambda: InProcess(lambda: cls(**(params or {})), limits=False))


def file_entry(path, name=None):
    """Your own file, run inside this program."""
    cls = load_file(path)
    return Entry(name or str(path), lambda: InProcess(cls))


def sandbox_entry(source, name, backend="docker"):
    return Entry(name, lambda: SandboxedBot(source, backend))


def _safe(obs):
    """The referee's answer for a bot that has none: check if that is free, otherwise fold."""
    return 0 if obs.to_call > 0 else 1


def _decide(e, obs):
    if not e.playing or e.out:
        return _safe(obs)
    answer, ms, error = e.runner.act(obs)
    if error is None and not is_answer(answer):
        error = f"act returned {answer!r}"[:240]
    if not e.runner.limits:
        if error:
            raise RuntimeError(f"house bot {e.name}: {error}")
        return answer
    e.decisions += 1
    e.slowest = max(e.slowest, ms)
    late = ms > ACT_MS
    if error is None and late:
        error = f"act took {ms:.0f} ms on the {obs.street}; the limit is {ACT_MS} ms"
    if error:
        e.strike(obs.hand_no, error, ms if late else 0)
        if not e.runner.alive:
            e.stopped()
        return _safe(obs)
    return answer


def _tell_end(e, hand, seat, no):
    if not e.playing or e.out:
        return
    ms, error = e.runner.hand_end(hand.result_for(seat, no))
    if e.runner.limits:
        late = ms > ON_HAND_END_MS
        if error is None and late:
            error = f"on_hand_end took {ms:.0f} ms; the limit is {ON_HAND_END_MS} ms"
        if error:
            e.strike(no, error, ms if late else 0)
            if not e.runner.alive:
                e.stopped()


def _start(e, seat, seed, no):
    e.playing = False
    if e.out:
        return
    e.runner = e.make()
    ms, error = e.runner.start(seat, Config(), seed)
    if error is None and e.runner.limits and ms > RESET_MS:
        error = f"reset took {ms:.0f} ms; the limit is {RESET_MS} ms"
    if error:
        e.strike(no, f"reset failed, so the bot folds this session. {error}")
        e.stopped()
    else:
        e.playing = True


def encode(hand, session, no):
    """A hand in the short form the website stores (web/lib/poker/encode.ts)."""
    streets = [" ".join(f"{a.seat}{_LETTER[a.kind]}{a.amount}" for a in hand.actions if a.street == s) for s in STREETS]
    while len(streets) > 1 and not streets[-1]:
        streets.pop()
    result = ";".join(f"{s}:{w}" + (f":{words}" if words else "") for s, w, words in hand.result)
    return [session, no, hand.deal.button, "".join(a + b for a, b in hand.deal.hole_cards), "".join(hand.board),
            "|".join(streets), result]


def play_match(entries, deals=DEALS, sessions=SESSIONS, seed=None, on_hand=None):
    """Plays six entries against each other.

    entries[j] sits in seat j in session 1 and one seat further each session. Without
    a seed the cards come from the system's secure random source.
    """
    if len(entries) != SEATS:
        raise ValueError(f"a table needs {SEATS} bots, got {len(entries)}")
    rng = secrets.SystemRandom() if seed is None else random.Random(seed)
    cards = make_deals(rng, deals)
    hands, no, pot = [], 0, 0
    chips = [[0] * sessions for _ in entries]
    with ThreadPoolExecutor(SEATS) as pool:
        for k in range(sessions):
            at = [entries[(seat - k) % SEATS] for seat in range(SEATS)]
            # Bots get a seed of their own; it says nothing about the cards.
            seeds = [rng.getrandbits(32) for _ in at]
            try:
                list(pool.map(_start, at, range(SEATS), seeds, [no + 1] * SEATS))
                for deal in cards:
                    no += 1
                    hand = Hand(deal)
                    while not hand.done:
                        hand.act(_decide(at[hand.to_act], hand.observe(no)))
                    for seat, e in enumerate(at):
                        _tell_end(e, hand, seat, no)
                    for seat, won in enumerate(hand.net()):
                        chips[(seat - k) % SEATS][k] += won
                    pot += hand.pot
                    hands.append(encode(hand, k + 1, no))
                    if on_hand:
                        on_hand(hand, no, [e.name for e in at])
            finally:
                list(pool.map(lambda e: e.runner and e.runner.stop(), at))
    bb = [[c / BIG_BLIND for c in row] for row in chips]
    totals = [sum(row) for row in bb]
    return {
        "names": [e.name for e in entries],
        "bbBySession": bb,
        "bb": totals,
        "bbPer100": [t / no * 100 for t in totals],
        "places": [1 + sum(o > t for o in totals) for t in totals],
        "totalPot": pot,
        "hands": hands,
        "reports": [e.report() for e in entries],
    }
