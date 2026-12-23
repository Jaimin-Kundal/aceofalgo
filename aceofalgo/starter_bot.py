# Player: Your Name (Roll No.)
# Bot: My First Bot

from aceofalgo import equity, preflop_strength


class Bot:
    def reset(self, seat, config, seed):
        """Runs once at the start of every session of 100 hands. Up to 2 seconds."""

    def act(self, obs):
        """Runs on every turn. Up to 100 ms. Return 0-4, or ("raise", amount)."""
        if obs.street == "preflop":
            strength = preflop_strength(obs.hole_cards)
            if strength > 0.7:
                return 3                                # raise the pot
            if strength > 0.45:
                return 1                                # check or call
            return 0 if obs.to_call else 1              # fold, unless checking is free

        win = equity(obs.hole_cards, obs.board, opponents=len(obs.active) - 1)
        price = obs.to_call / (obs.pot + obs.to_call) if obs.to_call else 0
        if win > 0.6:
            return 3
        if win > price + 0.05:
            return 1
        return 0 if obs.to_call else 1

    def on_hand_end(self, result):
        """Runs after every hand: who won, chips moved, cards shown. Up to 20 ms."""
