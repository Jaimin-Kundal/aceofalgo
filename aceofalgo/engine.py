"""One hand of six-player No-Limit Hold'em, from the blinds to the last chip.

    hand = Hand(deal)
    while not hand.done:
        obs = hand.observe()        # what the seat to act may see
        hand.act(1)                 # 0-4 or ("raise", amount)
    print(hand.net())               # chips won or lost, by seat

The website plays the same rules in TypeScript (web/lib/poker/game.ts).
"""

import math
from typing import NamedTuple

from .cards import DECK, card_index, describe, score_indices
from .constants import ACT_MS, BIG_BLIND, DEALS, ON_HAND_END_MS, RESET_MS, SEATS, SMALL_BLIND, STACK

STREETS = ("preflop", "flop", "turn", "river")
_BOARD = {"preflop": 0, "flop": 3, "turn": 4, "river": 5}


class Config(NamedTuple):
    """What `reset` receives about the league."""
    seats: int = SEATS
    small_blind: int = SMALL_BLIND
    big_blind: int = BIG_BLIND
    stack: int = STACK
    hands: int = DEALS
    act_ms: int = ACT_MS
    reset_ms: int = RESET_MS
    on_hand_end_ms: int = ON_HAND_END_MS


class Action(NamedTuple):
    seat: int
    street: str
    kind: str       # post, fold, check, call, raise or allin
    amount: int     # the seat's total bet on this street afterwards


class Obs(NamedTuple):
    """What `act` receives."""
    seat: int
    button: int
    hole_cards: tuple
    board: tuple
    street: str
    pot: int
    to_call: int
    stacks: tuple
    bets: tuple
    active: tuple
    min_raise_to: int
    max_raise_to: int
    legal: tuple
    history: tuple
    hand_no: int
    big_blind: int


class Result(NamedTuple):
    """What `on_hand_end` receives."""
    seat: int           # your seat
    hand_no: int
    button: int
    net: tuple          # chips each seat won or lost
    winners: tuple      # (seat, chips taken from the pot) for each winner
    shown: tuple        # by seat: two cards if shown at showdown, otherwise None
    board: tuple
    history: tuple


class Deal(NamedTuple):
    button: int
    hole_cards: tuple   # two cards for each seat
    board: tuple        # all five shared cards


def make_deals(rng, count=DEALS):
    """The deals of a match. `rng` is a random.Random or random.SystemRandom."""
    out = []
    for i in range(count):
        d = rng.sample(DECK, 2 * SEATS + 5)
        out.append(Deal(i % SEATS, tuple((d[2 * s], d[2 * s + 1]) for s in range(SEATS)), tuple(d[2 * SEATS:])))
    return out


def is_answer(d):
    """True for something a bot may return: 0 to 4, or ("raise", number)."""
    if isinstance(d, bool):
        return False
    if isinstance(d, int):
        return 0 <= d <= 4
    return (isinstance(d, (tuple, list)) and len(d) == 2 and d[0] == "raise"
            and isinstance(d[1], (int, float)) and not isinstance(d[1], bool) and math.isfinite(d[1]))


class Hand:
    def __init__(self, deal, stack=STACK):
        self.deal = deal
        self.street = "preflop"
        self.board = ()
        self.stacks = [stack] * SEATS
        self.bets = [0] * SEATS
        self.contrib = [0] * SEATS
        self.folded = [False] * SEATS
        self.allin = [False] * SEATS
        self.pending = [True] * SEATS
        # Set once a seat has acted since the last full raise: it may call but not raise again.
        self.closed = [False] * SEATS
        self.current_bet = BIG_BLIND
        self.last_raise = BIG_BLIND
        self.actions = []
        self.done = False
        self.showdown = False
        self.result = []        # (seat, chips won, hand in words or None)
        for k, blind in ((1, SMALL_BLIND), (2, BIG_BLIND)):
            seat = (deal.button + k) % SEATS
            self._put(seat, blind)
            self.actions.append(Action(seat, "preflop", "post", self.bets[seat]))
        self.to_act = (deal.button + 3) % SEATS

    def _put(self, seat, chips):
        chips = min(chips, self.stacks[seat])
        self.stacks[seat] -= chips
        self.bets[seat] += chips
        self.contrib[seat] += chips
        if self.stacks[seat] == 0:
            self.allin[seat] = True

    @property
    def pot(self):
        return sum(self.contrib)

    @property
    def active(self):
        return tuple(i for i in range(SEATS) if not self.folded[i])

    def _owed(self, seat):
        return self.current_bet - self.bets[seat]

    def _can_raise(self, seat):
        return not self.closed[seat] and self.stacks[seat] > self._owed(seat)

    def _max_to(self, seat):
        return self.bets[seat] + self.stacks[seat]

    def _min_to(self, seat):
        return min(self.current_bet + max(self.last_raise, BIG_BLIND), self._max_to(seat))

    def legal(self):
        seat = self.to_act
        owed, can = self._owed(seat), self._can_raise(seat)
        out = [0] if owed > 0 else []
        out.append(1)
        if can:
            out += [2, 3]
        if can or self.stacks[seat] <= owed:
            out.append(4)
        return tuple(out)

    def observe(self, hand_no=0):
        s = self.to_act
        return Obs(s, self.deal.button, self.deal.hole_cards[s], self.board, self.street, self.pot,
                   min(self._owed(s), self.stacks[s]), tuple(self.stacks), tuple(self.bets), self.active,
                   self._min_to(s), self._max_to(s), self.legal(), tuple(self.actions), hand_no, BIG_BLIND)

    def _resolve(self, d):
        """Turns an answer into (kind, total bet), fixing amounts that break the rules."""
        s = self.to_act
        owed, top = self._owed(s), self._max_to(s)
        if owed <= 0:
            call = ("check", self.bets[s])
        elif self.stacks[s] <= owed:
            call = ("allin", top)
        else:
            call = ("call", self.current_bet)
        if d == 0:
            return ("fold", self.bets[s]) if owed > 0 else call
        if d == 1:
            return call
        if d == 4:
            return call if top > self.current_bet and not self._can_raise(s) else ("allin", top)
        if not self._can_raise(s):
            return call
        if d in (2, 3):
            after_call = self.pot + owed
            to = self.current_bet + (after_call // 2 if d == 2 else after_call)
        else:
            to = math.floor(d[1])
        to = max(to, self._min_to(s))
        return ("allin", top) if to >= top else ("raise", to)

    def act(self, d):
        """Plays an answer for the seat to act and returns the recorded Action."""
        if self.done:
            raise ValueError("the hand is over")
        if not is_answer(d):
            raise ValueError(f"not an answer: {d!r}")
        s = self.to_act
        kind, to = self._resolve(d)
        if kind == "fold":
            self.folded[s] = True
        else:
            self._put(s, to - self.bets[s])
        self.pending[s] = False
        if self.bets[s] > self.current_bet:
            raised = self.bets[s] - self.current_bet
            self.current_bet = self.bets[s]
            if raised >= max(self.last_raise, BIG_BLIND):
                self.last_raise = raised
                self.closed = [False] * SEATS
            for i in range(SEATS):
                if i != s and not self.folded[i] and not self.allin[i]:
                    self.pending[i] = True
        self.closed[s] = True
        action = Action(s, self.street, kind, self.bets[s])
        self.actions.append(action)
        self._advance(s)
        return action

    def _next_pending(self, seat):
        for k in range(1, SEATS + 1):
            i = (seat + k) % SEATS
            if self.pending[i] and not self.folded[i] and not self.allin[i]:
                return i
        return None

    def _advance(self, seat):
        if len(self.active) == 1:
            return self._finish(False)
        self.to_act = self._next_pending(seat)
        while self.to_act is None:
            if self.street == "river":
                return self._finish(True)
            self.street = STREETS[STREETS.index(self.street) + 1]
            self.board = self.deal.board[:_BOARD[self.street]]
            self.bets = [0] * SEATS
            self.current_bet, self.last_raise = 0, BIG_BLIND
            self.closed = [False] * SEATS
            able = [i for i in self.active if not self.allin[i]]
            # With one player or none left to bet, the rest of the board is just dealt.
            self.pending = [len(able) > 1 and i in able for i in range(SEATS)]
            self.to_act = self._next_pending(self.deal.button)

    def _finish(self, showdown):
        self.done, self.to_act = True, None
        live = self.active
        if not showdown:
            self.result = [(live[0], self.pot, None)]
            return
        self.showdown = True
        board = [card_index(c) for c in self.board]
        score = {i: score_indices([card_index(c) for c in self.deal.hole_cards[i]] + board) for i in live}
        won, below = [0] * SEATS, 0
        for level in sorted({c for c in self.contrib if c}):
            amount = sum(max(0, min(c, level) - below) for c in self.contrib)
            below = level
            # Chips above every live player's bet go back to the live player who bet most.
            pool = [i for i in live if self.contrib[i] >= level] or [max(live, key=lambda i: self.contrib[i])]
            best = max(score[i] for i in pool)
            winners = [i for i in pool if score[i] == best]
            share, odd = divmod(amount, len(winners))
            for w in winners:
                won[w] += share
            # Odd chips go one each to the first winners after the button.
            for w in sorted(winners, key=lambda i: (i - self.deal.button - 1) % SEATS)[:odd]:
                won[w] += 1
        self.result = [(i, won[i], describe(score[i])) for i in range(SEATS) if won[i]]

    def net(self):
        out = [-c for c in self.contrib]
        for seat, chips, _ in self.result:
            out[seat] += chips
        return tuple(out)

    def result_for(self, seat, hand_no=0):
        shown = tuple(self.deal.hole_cards[i] if self.showdown and not self.folded[i] else None for i in range(SEATS))
        return Result(seat, hand_no, self.deal.button, self.net(), tuple((s, w) for s, w, _ in self.result),
                      shown, self.board, tuple(self.actions))
