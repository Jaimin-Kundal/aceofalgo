"""The first upload check: reads a bot's code without running it.

This finds mistakes early and explains them. It is not what keeps the league
safe; the sandbox does that.
"""

import ast
import re

from .constants import MAX_BYTES

ALLOWED = frozenset("""
    aceofalgo numpy
    abc array base64 bisect collections contextlib copy dataclasses decimal enum fractions functools
    heapq io itertools json math numbers operator random re statistics string struct time typing zlib
    __future__
""".split())
BLOCKED_CALLS = frozenset("open eval exec compile input breakpoint __import__".split())
BLOCKED_NAMES = frozenset("__subclasses__ __globals__ __builtins__ __code__ __bases__ __mro__ __loader__ __spec__".split())
METHODS = {"reset": 3, "act": 1, "on_hand_end": 1}
HINTS = {
    "torch": "PyTorch is not installed. Train with it at home, then run the network with NumPy: see `aceofalgo pack`",
    "tensorflow": "TensorFlow is not installed. Train with it at home, then run the network with NumPy: see `aceofalgo pack`",
    "os": "bots cannot use files or the system",
    "sys": "bots cannot use files or the system",
    "league": "the league library is called aceofalgo",
}


def check_source(source):
    """Returns a list of (line, problem). An empty list means the file passes."""
    size = len(source.encode("utf-8", "replace"))
    if size > MAX_BYTES:
        return [(0, f"the file is {size / 1024 / 1024:.2f} MB; the limit is 1 MB")]
    try:
        tree = ast.parse(source, "bot.py")
    except (SyntaxError, ValueError, RecursionError, MemoryError) as e:
        return [(getattr(e, "lineno", None) or 0, f"Python cannot read this: {getattr(e, 'msg', None) or e}")]

    problems = []
    head = "\n".join(source.lstrip("\ufeff").splitlines()[:10])
    for label in ("Player", "Bot"):
        if not re.search(rf"^#\s*{label}:\s*\S", head, re.MULTILINE):
            problems.append((1, f'add a comment line "# {label}: ..." at the top'))

    for node in ast.walk(tree):
        line = getattr(node, "lineno", 0)
        modules = []
        if isinstance(node, ast.Import):
            modules = [a.name for a in node.names]
        elif isinstance(node, ast.ImportFrom):
            modules = [node.module or "."] if not node.level else ["."]
        for m in modules:
            top = m.split(".")[0]
            if top not in ALLOWED:
                problems.append((line, f"`import {m}` is not allowed: " + HINTS.get(top, "only the standard maths and data modules, NumPy and aceofalgo are")))
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id in BLOCKED_CALLS:
            problems.append((line, f"`{node.func.id}()` is not allowed"))
        name = node.attr if isinstance(node, ast.Attribute) else node.id if isinstance(node, ast.Name) else None
        if name in BLOCKED_NAMES:
            problems.append((line, f"`{name}` is not allowed"))

    bot = next((n for n in tree.body if isinstance(n, ast.ClassDef) and n.name == "Bot"), None)
    if not bot:
        problems.append((0, "the file does not define a class named Bot"))
    elif not bot.bases:
        have = {n.name: n for n in bot.body if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef))}
        for name, count in METHODS.items():
            f = have.get(name)
            if not f:
                problems.append((bot.lineno, f"Bot needs a method named {name}"))
            elif isinstance(f, ast.AsyncFunctionDef):
                problems.append((f.lineno, f"{name} must be an ordinary method, not async"))
            elif not f.args.vararg and len(f.args.posonlyargs + f.args.args) - len(f.args.defaults) > count + 1:
                problems.append((f.lineno, f"{name} takes too many arguments"))
    return sorted(set(problems))
