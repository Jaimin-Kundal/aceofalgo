"""Cards and hand strength.

A card is two characters, rank then suit: "As", "Td". Inside the library it is
also a number from 0 to 51: rank * 4 + suit.
"""

import numpy as np

RANKS = "23456789TJQKA"
SUITS = "shdc"
DECK = tuple(r + s for r in RANKS for s in SUITS)
_INDEX = {c: i for i, c in enumerate(DECK)}

_WORDS = ["two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "jack", "queen", "king", "ace"]
_PLURAL = [w + ("es" if w == "six" else "s") for w in _WORDS]


def card_index(card):
    try:
        return _INDEX[card]
    except KeyError:
        raise ValueError(f"not a card: {card!r} (write rank then suit, like 'As' or 'Td')") from None


# Tables over every set of ranks, held as a 13-bit mask.
_COUNT = [bin(m).count("1") for m in range(1 << 13)]
_TOP = [m.bit_length() - 1 for m in range(1 << 13)]


def _straight(mask):
    for hi in range(12, 3, -1):
        run = 0b11111 << (hi - 4)
        if mask & run == run:
            return hi
    return 3 if mask & 0b1000000001111 == 0b1000000001111 else -1


_STRAIGHT = [_straight(m) for m in range(1 << 13)]


def _pack_top(mask, n):
    """The n highest ranks of a mask, four bits each, highest first."""
    out = 0
    for _ in range(n):
        hi = _TOP[mask]
        out = out * 16 + max(hi, 0)
        if hi >= 0:
            mask &= ~(1 << hi)
    return out


_TOP2 = [_pack_top(m, 2) for m in range(1 << 13)]
_TOP3 = [_pack_top(m, 3) for m in range(1 << 13)]
_TOP5 = [_pack_top(m, 5) for m in range(1 << 13)]
_CAT = 16**5


def score_indices(cards):
    """Score of 5 to 7 card numbers. A bigger score is a better hand."""
    m = [0, 0, 0, 0]
    for c in cards:
        m[c & 3] |= 1 << (c >> 2)
    a, b, c, d = m
    ranks = a | b | c | d
    for suit in m:
        if _COUNT[suit] >= 5:
            hi = _STRAIGHT[suit]
            return 8 * _CAT + hi * 65536 if hi >= 0 else 5 * _CAT + _TOP5[suit]
    ab, cd, a_b, c_d = a & b, c & d, a | b, c | d
    two = ab | cd | (a_b & c_d)
    if two:
        four = ab & cd
        if four:
            q = _TOP[four]
            return 7 * _CAT + q * 65536 + _TOP[ranks & ~(1 << q)] * 4096
        three = (ab & c_d) | (cd & a_b)
        if three:
            t = _TOP[three]
            rest = two & ~(1 << t)
            if rest:
                return 6 * _CAT + t * 65536 + _TOP[rest] * 4096
    hi = _STRAIGHT[ranks]
    if hi >= 0:
        return 4 * _CAT + hi * 65536
    if not two:
        return _TOP5[ranks]
    if three:
        return 3 * _CAT + t * 65536 + _TOP2[ranks & ~(1 << t)] * 256
    p = _TOP[two]
    rest = two & ~(1 << p)
    if rest:
        q = _TOP[rest]
        return 2 * _CAT + p * 65536 + q * 4096 + _TOP[ranks & ~(1 << p) & ~(1 << q)] * 256
    return _CAT + p * 65536 + _TOP3[ranks & ~(1 << p)] * 16


def evaluate(cards):
    """Strength of 5 to 7 cards like ["As", "Kd", ...]. Bigger is better; equal means a tie."""
    if not 5 <= len(cards) <= 7:
        raise ValueError(f"evaluate needs 5 to 7 cards, got {len(cards)}")
    return score_indices([card_index(c) for c in cards])


_N = {name: np.array(t, dtype=np.int64) for name, t in
      {"count": _COUNT, "top": _TOP, "straight": _STRAIGHT, "top2": _TOP2, "top3": _TOP3, "top5": _TOP5}.items()}


def score_many(cards):
    """score_indices for many hands at once: an (N, 5 to 7) array of card numbers in, N scores out."""
    cards = np.asarray(cards, dtype=np.int64)
    bits = np.left_shift(1, cards >> 2)
    suits = cards & 3
    m = [np.bitwise_or.reduce(np.where(suits == s, bits, 0), axis=1) for s in range(4)]
    a, b, c, d = m
    top = _N["top"]
    ranks = a | b | c | d
    ab, cd, a_b, c_d = a & b, c & d, a | b, c | d
    two = ab | cd | (a_b & c_d)
    three = (ab & c_d) | (cd & a_b)
    four = ab & cd

    def drop(mask, rank):
        return mask & ~np.left_shift(1, np.maximum(rank, 0))

    out = _N["top5"][ranks]
    p = top[two]
    rest = drop(two, p)
    q = top[rest]
    out = np.where(two > 0, _CAT + p * 65536 + _N["top3"][drop(ranks, p)] * 16, out)
    kick = np.maximum(top[drop(drop(ranks, p), q)], 0)
    out = np.where(rest > 0, 2 * _CAT + p * 65536 + q * 4096 + kick * 256, out)
    t = top[three]
    out = np.where(three > 0, 3 * _CAT + t * 65536 + _N["top2"][drop(ranks, t)] * 256, out)
    hi = _N["straight"][ranks]
    out = np.where(hi >= 0, 4 * _CAT + hi * 65536, out)
    for suit in m:
        flush = _N["count"][suit] >= 5
        if flush.any():
            sf = _N["straight"][suit]
            out = np.where(flush, np.where(sf >= 0, 8 * _CAT + sf * 65536, 5 * _CAT + _N["top5"][suit]), out)
    pair2 = drop(two, t)
    out = np.where((three > 0) & (pair2 > 0), 6 * _CAT + t * 65536 + top[pair2] * 4096, out)
    f = top[four]
    return np.where(four > 0, 7 * _CAT + f * 65536 + top[drop(ranks, f)] * 4096, out)


def describe(score):
    """A score in words, such as "two pair, kings and sevens"."""
    cat, r0, r1 = score // _CAT, score // 65536 % 16, score // 4096 % 16
    if cat == 8:
        return "a royal flush" if r0 == 12 else f"a straight flush, {_WORDS[r0]} high"
    if cat == 7:
        return f"four {_PLURAL[r0]}"
    if cat == 6:
        return f"a full house, {_PLURAL[r0]} full of {_PLURAL[r1]}"
    if cat == 5:
        return f"a flush, {_WORDS[r0]} high"
    if cat == 4:
        return f"a straight, {_WORDS[r0]} high"
    if cat == 3:
        return f"three {_PLURAL[r0]}"
    if cat == 2:
        return f"two pair, {_PLURAL[r0]} and {_PLURAL[r1]}"
    if cat == 1:
        return f"a pair of {_PLURAL[r0]}"
    return f"{_WORDS[r0]} high"


def equity(hole, board, opponents=1, samples=400, rng=None):
    """Your chance of winning against `opponents` random hands, from 0 to 1. Ties count as a share.

    400 samples are right to within about 5%.
    """
    if not 1 <= opponents <= 5:
        raise ValueError("opponents must be 1 to 5")
    rng = np.random.default_rng() if rng is None else rng
    mine = [card_index(c) for c in hole]
    known = [card_index(c) for c in board]
    pool = np.array([c for c in range(52) if c not in mine and c not in known])
    need = 5 - len(known)
    draw = need + 2 * opponents
    picks = pool[np.argpartition(rng.random((samples, len(pool))), draw - 1, axis=1)[:, :draw]]
    # argpartition leaves the drawn cards in no useful order, so shuffle who gets what.
    picks = rng.permuted(picks, axis=1)
    shared = np.concatenate([np.tile(np.array(known, dtype=np.int64), (samples, 1)), picks[:, :need]], axis=1)
    me = score_many(np.concatenate([np.tile(np.array(mine), (samples, 1)), shared], axis=1))
    wins, ties = np.ones(samples, bool), np.ones(samples)
    for o in range(opponents):
        them = score_many(np.concatenate([picks[:, need + 2 * o:need + 2 * o + 2], shared], axis=1))
        wins &= them <= me
        ties += them == me
    return float((wins / ties).mean())


def preflop_strength(hole):
    """A quick score for two starting cards, 0 (worst) to 1 (aces). No simulation."""
    a, b = RANKS.index(hole[0][0]), RANKS.index(hole[1][0])
    hi, lo = max(a, b), min(a, b)
    base = (1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 10)[hi]
    if a == b:
        score = max(5, base * 2)
    else:
        gap = hi - lo - 1
        score = base + (2 if hole[0][1] == hole[1][1] else 0) - (0, 1, 2, 4, 5)[min(gap, 4)]
        if gap <= 1 and hi < 10:
            score += 1
    return max(0.0, min(1.0, (score + 1) / 21))
