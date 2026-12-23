"""Builds the starter kit players download, and tells the website which engine it expects.

    python scripts/build_kit.py

Run it after any change to the aceofalgo folder, the examples or the kit's README.
A test fails until you do.
"""

import json
import pathlib
import sys
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from aceofalgo.sandbox.wire import engine_hash  # noqa: E402

KIT = ROOT / "web/public/starter-kit.zip"
ENGINE = ROOT / "web/config/engine.json"
TOP = "aceofalgo-starter-kit"


def files():
    """What goes into the kit: name inside the zip, then the file's bytes."""
    out = {"README.md": ROOT / "starter-kit/README.md", "pyproject.toml": ROOT / "pyproject.toml", "LICENSE": ROOT / "LICENSE",
           "my_bot.py": ROOT / "examples/my_bot.py", "nn_bot.py": ROOT / "examples/nn_bot.py"}
    for p in [ROOT / "aceofalgo/README.md", *sorted((ROOT / "aceofalgo").rglob("*.py"))]:
        out[p.relative_to(ROOT).as_posix()] = p
    return {f"{TOP}/{name}": p.read_bytes() for name, p in out.items()}


def main():
    KIT.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(KIT, "w", zipfile.ZIP_DEFLATED) as z:
        for name, data in files().items():
            z.writestr(zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0)), data, zipfile.ZIP_DEFLATED)
    ENGINE.write_text(json.dumps({"engine": engine_hash()}) + "\n")
    print(f"Wrote {KIT.relative_to(ROOT)} ({KIT.stat().st_size // 1024} KB) for engine {engine_hash()}")


if __name__ == "__main__":
    main()
