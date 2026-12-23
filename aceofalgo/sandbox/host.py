"""The program inside the sandbox: loads one bot and answers the referee.

The bot's code arrives as a message, so nothing has to be mounted. The bot's own
print() output is thrown away and cannot mix with the answers.
"""

import json
import os
import sys
import time


def _where(error):
    """The error in one line, with the line of bot.py it came from."""
    line, tb = None, error.__traceback__
    while tb:
        if tb.tb_frame.f_code.co_filename == "bot.py":
            line = tb.tb_lineno
        tb = tb.tb_next
    if isinstance(error, SyntaxError):
        line = error.lineno
    return f"{type(error).__name__}: {error}"[:240] + (f" (line {line})" if line else "")


def main():
    # Keep private copies of the real input and output, then point the usual ones at nothing.
    reader = os.fdopen(os.dup(0), "rb")
    writer = os.fdopen(os.dup(1), "wb", buffering=0)
    null = os.open(os.devnull, os.O_RDWR)
    for fd in (0, 1, 2):
        os.dup2(null, fd)

    import numpy  # noqa: F401 - loaded early so it does not count against the bot's time

    import aceofalgo  # noqa: F401
    from aceofalgo.engine import is_answer
    from aceofalgo.loader import load_source
    from aceofalgo.sandbox import wire

    writer.write(wire.dumps("ready", wire.engine_hash()))
    bot = None
    for line in reader:
        kind, *body = json.loads(line)
        answer, error = None, None
        start = time.perf_counter()
        try:
            if kind == "reset":
                source, seat, config, seed = body
                bot = load_source(source)()
                bot.reset(seat, wire.load_config(config), seed)
            elif kind == "act":
                answer = bot.act(wire.load_obs(body[0]))
            elif kind == "end":
                bot.on_hand_end(wire.load_result(body[0]))
        except BaseException as e:  # noqa: BLE001 - a bot may raise anything, even SystemExit
            error = _where(e)
        ms = (time.perf_counter() - start) * 1000
        if kind == "act" and error is None:
            answer = _plain(answer)
            if not is_answer(answer):
                error, answer = f"act returned {answer!r}"[:240], None
        writer.write(wire.dumps(answer, round(ms, 2), error))


def _plain(answer):
    """NumPy numbers count as ordinary numbers."""
    if isinstance(answer, (tuple, list)):
        return [_plain(a) for a in answer[:3]]
    if type(answer).__module__ == "numpy" and hasattr(answer, "item") and getattr(answer, "size", 1) == 1:
        return answer.item()
    return answer


if __name__ == "__main__":
    sys.exit(main())
