"""The house bots, levels 0 to 4. They follow the same class as every player's bot."""

import random

import numpy as np

from .cards import equity, preflop_strength


class _House:
    def __init__(self, **params):
        self.p = params

    def reset(self, seat, config, seed):
        self.rng = random.Random(seed)
        self.np_rng = np.random.default_rng(self.rng.getrandbits(64))

    def on_hand_end(self, result):
        pass

    def odds(self, obs, samples):
        return equity(obs.hole_cards, obs.board, max(1, len(obs.active) - 1), int(samples), self.np_rng)


def _pass(obs):
    return 0 if obs.to_call > 0 else 1


class Random(_House):
    """Level 0: random legal actions."""

    def act(self, obs):
        weight = {0: 3, 1: 4, 2: 2, 3: 1, 4: 0.3}
        return self.rng.choices(obs.legal, [weight[a] for a in obs.legal])[0]


class Station(_House):
    """Level 1: always checks or calls."""

    def act(self, obs):
        return 1


class Rock(_House):
    """Level 2: plays only strong starting hands and raises them hard."""

    def act(self, obs):
        tight = self.p.get("tight", 0.55)
        if obs.street == "preflop":
            pre = preflop_strength(obs.hole_cards)
            if pre < tight:
                return _pass(obs)
            return 3 if pre > tight + 0.2 else 2
        win = self.odds(obs, 120)
        if win > 0.6:
            return 3
        return 1 if win > 0.35 else _pass(obs)


class Maniac(_House):
    """Level 3: raises most hands and bluffs a lot."""

    def act(self, obs):
        r = self.rng.random
        can_raise = 2 in obs.legal
        if obs.street == "preflop":
            if can_raise and r() < self.p.get("aggression", 0.75):
                return 2 if r() < 0.7 else 3
            return 0 if obs.to_call > obs.big_blind * 6 and preflop_strength(obs.hole_cards) < 0.3 else 1
        if can_raise and r() < self.p.get("bluff", 0.45):
            return 2 if r() < 0.5 else 3
        if r() < 0.04 and 4 in obs.legal:
            return 4
        return 0 if obs.to_call > obs.pot * 0.8 and r() < 0.35 else 1


class Shark(_House):
    """Level 4: uses win odds and seat position, bluffs sometimes."""

    def act(self, obs):
        bluff = self.p.get("bluff", 0.12)
        late = (obs.seat - obs.button) % 6 in (0, 5)
        can_raise = 2 in obs.legal
        if obs.street == "preflop":
            pre, opening = preflop_strength(obs.hole_cards), 0.42 if late else 0.5
            if pre > 0.78 and can_raise:
                return 3
            if pre > opening and can_raise and obs.to_call <= obs.big_blind:
                return 2
            if pre > opening - 0.06 and obs.to_call <= obs.big_blind * 4:
                return 1
            if late and can_raise and obs.to_call <= obs.big_blind and self.rng.random() < bluff:
                return 2
            return _pass(obs)
        win = self.odds(obs, self.p.get("samples", 220))
        strong = 1 / max(2, len(obs.active)) + 0.25
        if win > strong + 0.15 and can_raise:
            return 3
        if win > strong and can_raise:
            return 2
        if obs.to_call == 0:
            return 2 if can_raise and self.rng.random() < bluff * (1.6 if late else 1) else 1
        return 1 if win > obs.to_call / (obs.pot + obs.to_call) + self.p.get("margin", 0.04) else 0


HOUSE = {"random": Random, "station": Station, "rock": Rock, "maniac": Maniac, "shark": Shark}
