"""Loads a Bot class from a file or from text."""

import pathlib
import sys
import types


def load_source(source, name="bot.py"):
    module = types.ModuleType("bot")
    module.__file__ = name
    sys.modules["bot"] = module     # dataclasses and pickling look their module up by name
    exec(compile(source, name, "exec"), module.__dict__)
    bot = getattr(module, "Bot", None)
    if not isinstance(bot, type):
        raise TypeError("the file does not define a class named Bot")
    return bot


def load_file(path):
    return load_source(pathlib.Path(path).read_text(encoding="utf-8"))
