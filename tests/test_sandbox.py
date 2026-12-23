"""The sandbox. Docker cases run when ACEOFALGO_DOCKER_TESTS=1 and the image is built."""

import os
import random
import subprocess
import time

import pytest

from aceofalgo.cli import validate
from aceofalgo.engine import Config, Hand, make_deals
from aceofalgo.match import house_entry, play_match, sandbox_entry
from aceofalgo.sandbox import SandboxedBot



HEAD = "# Player: A\n# Bot: B\n"
DOCKER = os.environ.get("ACEOFALGO_DOCKER_TESTS") == "1"
needs_docker = pytest.mark.skipif(not DOCKER, reason="set ACEOFALGO_DOCKER_TESTS=1")
both = pytest.mark.parametrize("backend", ["process", pytest.param("docker", marks=needs_docker)])


def bot(act="return 1", reset="pass", top="", end="pass"):
    return f"{HEAD}{top}\nclass Bot:\n def reset(self, seat, config, seed):\n  {reset}\n def act(self, obs):\n  {act}\n def on_hand_end(self, result):\n  {end}\n"


def run(source, backend, deals=3, sessions=1):
    e = sandbox_entry(source, "me", backend)
    r = play_match([e, *(house_entry("station") for _ in range(5))], deals=deals, sessions=sessions, seed=1)
    return r, r["reports"][0]


def obs():
    return Hand(make_deals(random.Random(1), 1)[0]).observe(1)


@both
def test_a_good_bot_sees_real_objects(backend):
    source = bot(act="self.n = obs.history[0].kind; assert obs.hole_cards[0] and self.n == 'post'; print('noise'); return 1",
                 reset="assert config.big_blind == 2",
                 end="assert result.history[0].kind == 'post' and len(result.net) == 6 and result.winners")
    _, rep = run(source, backend)
    assert rep["strikes"] == 0, rep


@both
def test_numpy_answers_count(backend):
    _, rep = run(bot(top="import numpy as np", act="return np.argmax(np.array([0, 5, 1]))"), backend)
    assert rep["strikes"] == 0, rep


@both
def test_errors_name_the_line(backend):
    _, rep = run(bot(act="return 1 / 0"), backend)
    assert "ZeroDivisionError" in rep["errors"][0]["error"] and "(line 8)" in rep["errors"][0]["error"]


@both
@pytest.mark.parametrize("act", ["raise SystemExit", "return 'fold'", "return 7"])
def test_bad_answers_are_strikes(backend, act):
    _, rep = run(bot(act=act), backend)
    assert rep["strikes"] >= 3


@both
def test_late_answers_are_strikes(backend):
    _, rep = run(bot(top="import time", act="time.sleep(0.15); return 1"), backend)
    assert rep["strikes"] >= 3 and "limit is 100 ms" in rep["errors"][0]["error"]


@both
def test_a_silent_bot_is_stopped(backend):
    start = time.time()
    _, rep = run(bot(act="\n  while True: pass"), backend)
    assert rep["strikes"] == 1 and "no answer" in rep["errors"][0]["error"]
    assert time.time() - start < 15


@both
def test_a_dead_process_is_noticed(backend):
    _, rep = run(bot(top="import signal, os", act="os.kill(os.getpid(), signal.SIGKILL)" if backend == "process" else "os._exit(1)"), backend)
    assert rep["strikes"] == 1 and "ended" in rep["errors"][0]["error"]


@both
def test_slow_reset_folds_the_session(backend):
    _, rep = run(bot(top="import time", reset="time.sleep(5)"), backend)
    assert "reset failed" in rep["errors"][0]["error"]


@both
def test_nothing_survives_a_session(backend):
    source = bot(top="import aceofalgo", reset="assert not hasattr(aceofalgo, 'secret'); aceofalgo.secret = 1")
    _, rep = run(source, backend, sessions=3)
    assert rep["strikes"] == 0, rep


def test_forged_messages_do_not_crash_the_referee():
    forge = "import os\nfor fd in range(3, 20):\n try: os.write(fd, b'garbage\\n[1]\\n{\"a\":2}\\n')\n except OSError: pass\n"
    _, rep = run(bot(top=forge), "process")
    assert rep["strikes"] >= 1


def test_validate_reports():
    assert validate(bot())["ok"]
    bad = validate(bot(act="return None"))
    assert not bad["ok"] and "too many strikes" in bad["problems"][0]["text"] and "act returned None" in bad["problems"][1]["text"]
    assert not validate(bot(reset="1/0"))["ok"]
    assert validate("import os")["problems"]


@needs_docker
def test_docker_locks_the_bot_in():
    """The bot tries each thing itself and reports through the hole it is allowed: an error message."""
    top = '''
import os, socket
def tries():
    found = []
    try: socket.create_connection(("1.1.1.1", 53), 0.5); found.append("network")
    except OSError: pass
    for path in ("/tmp/x", "/opt/league/x", "/dev/shm/x", "/var/tmp/x"):
        try: open(path, "w").close(); found.append("wrote " + path)
        except OSError: pass
    if os.getuid() == 0: found.append("root")
    if os.path.exists("/var/run/docker.sock"): found.append("docker socket")
    caps = [l for l in open("/proc/self/status") if l.startswith("CapEff")][0].split()[1]
    if int(caps, 16): found.append("caps " + caps)
    left = {k for k in os.environ if "KEY" in k and k != "GPG_KEY" or "TOKEN" in k or "SUPABASE" in k}
    return found + sorted(left)
'''
    os.environ["SUPABASE_FAKE_KEY"] = "leak"
    try:
        _, rep = run(bot(top=top, reset="raise RuntimeError('FOUND ' + str(tries()))"), "docker")
    finally:
        del os.environ["SUPABASE_FAKE_KEY"]
    assert "FOUND []" in rep["errors"][0]["error"], rep


@needs_docker
@pytest.mark.parametrize("greedy", ["x = bytearray(900 * 1024 * 1024)", "import os\n  for _ in range(500): os.fork()"])
def test_docker_limits_memory_and_processes(greedy):
    _, rep = run(bot(reset=greedy), "docker")
    assert "reset failed" in rep["errors"][0]["error"]


@needs_docker
def test_docker_leaves_no_containers_behind():
    b = SandboxedBot(bot(act="\n  while True: pass"))
    assert b.start(0, Config(), 1)[1] is None
    name = b.name
    assert "no answer" in b.act(obs())[2]
    for _ in range(50):
        left = subprocess.run(["docker", "ps", "-aq", "--filter", f"name={name}"], capture_output=True, text=True).stdout.strip()
        if not left:
            break
        time.sleep(0.1)
    assert not left


def test_stopping_the_worker_does_not_reach_the_bots():
    bot = SandboxedBot("class Bot:\n def reset(self, *a): pass\n", "process")
    try:
        assert bot.start(0, Config(), 1)[1] is None
        assert os.getpgid(bot.proc.pid) != os.getpgid(0)
    finally:
        bot.stop()
