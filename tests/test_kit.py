"""The starter kit on the website is up to date and works on its own."""

import json
import pathlib
import subprocess
import sys
import zipfile

from aceofalgo.sandbox.wire import engine_hash

ROOT = pathlib.Path(__file__).parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import build_kit  # noqa: E402


def test_the_kit_matches_the_library():
    with zipfile.ZipFile(build_kit.KIT) as z:
        inside = {n: z.read(n) for n in z.namelist()}
    assert inside == build_kit.files(), "run: python scripts/build_kit.py"
    assert json.loads(build_kit.ENGINE.read_text())["engine"] == engine_hash(), "run: python scripts/build_kit.py"


def test_the_kit_runs_where_it_is_unpacked(tmp_path):
    with zipfile.ZipFile(build_kit.KIT) as z:
        z.extractall(tmp_path)
    r = subprocess.run([sys.executable, "-m", "aceofalgo", "play", "my_bot.py", "--hands", "2"],
                       capture_output=True, text=True, cwd=tmp_path / build_kit.TOP, check=True)
    assert "Hand 2" in r.stdout
