"""Messages between the referee and a bot's process: one JSON list per line."""

import hashlib
import json
import pathlib

from ..engine import Action, Config, Obs, Result


def _tup(v):
    return tuple(_tup(x) for x in v) if isinstance(v, list) else v


def _actions(v):
    return tuple(Action(*a) for a in v)


def dumps(*parts):
    return json.dumps(parts, separators=(",", ":")).encode() + b"\n"


def load_obs(v):
    o = Obs(*_tup(v))
    return o._replace(history=_actions(v[Obs._fields.index("history")]))


def load_result(v):
    r = Result(*_tup(v))
    return r._replace(history=_actions(v[Result._fields.index("history")]))


def load_config(v):
    return Config(*v)


def engine_hash():
    """Changes whenever the rules or the protocol change, so a stale sandbox image is noticed."""
    root = pathlib.Path(__file__).resolve().parent.parent
    h = hashlib.sha256()
    for name in ("cards.py", "constants.py", "engine.py", "house.py", "sandbox/host.py", "sandbox/wire.py"):
        h.update((root / name).read_bytes().replace(b"\r\n", b"\n"))
    return h.hexdigest()[:12]
