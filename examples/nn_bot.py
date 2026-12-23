# Player: Your Name (Roll No.)
# Bot: My Network Bot
"""A bot that plays with a trained network.

Train at home with anything you like. Save arrays called w1, b1, w2 and b2 (10
numbers in, 64 hidden, 5 actions out) with np.savez, then put them in this file:

    aceofalgo pack weights.npz --into nn_bot.py
"""

import numpy as np

from aceofalgo import equity, nn, preflop_strength, unpack_weights

WEIGHTS = ""

STREETS = ("preflop", "flop", "turn", "river")


def features(obs):
    """Ten numbers, all roughly between 0 and 1. Training must use the same function."""
    others = len(obs.active) - 1
    win = equity(obs.hole_cards, obs.board, others, 200) if obs.board else preflop_strength(obs.hole_cards)
    raises = sum(a.kind in ("raise", "allin") for a in obs.history)
    return np.array([
        win,
        others / 5,
        obs.to_call / (obs.pot + obs.to_call),
        min(obs.pot / 200, 1),
        obs.stacks[obs.seat] / 200,
        ((obs.seat - obs.button) % 6) / 5,
        min(raises / 4, 1),
        *(obs.street == s for s in STREETS[1:]),
    ], dtype=np.float32)


class Bot:
    def reset(self, seat, config, seed):
        self.w = unpack_weights(WEIGHTS)

    def act(self, obs):
        hidden = nn.relu(nn.linear(features(obs), self.w["w1"], self.w["b1"]))
        values = nn.linear(hidden, self.w["w2"], self.w["b2"])
        return max(obs.legal, key=lambda a: values[a])

    def on_hand_end(self, result):
        pass
