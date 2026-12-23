"""Ace of Algo: the league library. Write a poker bot, test it, upload it."""

from .cards import DECK, describe, equity, evaluate, preflop_strength
from .engine import Action, Config, Deal, Hand, Obs, Result, make_deals
from .match import file_entry, house_entry, play_match
from .weights import pack_weights, unpack_weights

__version__ = "0.1.0"
__all__ = ["DECK", "Action", "Config", "Deal", "Hand", "Obs", "Result", "describe", "equity", "evaluate", "file_entry",
           "house_entry", "make_deals", "pack_weights", "play_match", "preflop_strength", "unpack_weights"]
