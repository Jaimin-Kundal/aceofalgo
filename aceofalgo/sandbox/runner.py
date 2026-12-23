"""The referee's side of the sandbox: starts a bot's process, asks it things, stops it."""

import json
import os
import pathlib
import select
import subprocess
import sys
import time
import uuid

from ..constants import RESET_MS, SILENT_MS
from . import wire

IMAGE = os.environ.get("SANDBOX_IMAGE", "aceofalgo-sandbox")
MAX_LINE = 65536
# Time for the container itself to start. This is ours, not the bot's.
START_S = 60


class SandboxError(Exception):
    """The sandbox is broken: our problem, never the bot's fault."""


def docker_command(name, image=IMAGE):
    return ["docker", "run", "--rm", "--interactive", "--name", name,
            "--network", "none", "--ipc", "none", "--read-only", "--memory", "512m", "--memory-swap", "512m",
            "--cpus", "1", "--pids-limit", "64", "--cap-drop", "ALL",
            "--security-opt", "no-new-privileges", "--log-driver", "none", image]


class SandboxedBot:
    """One bot for one session. A new session needs a new SandboxedBot, so nothing is remembered.

    backend "docker" is the real sandbox. "process" is an ordinary child process with
    no protection: only for your own bot, on your own computer.
    """

    limits = True

    def __init__(self, source, backend="docker"):
        self.source, self.backend = source, backend
        self.proc, self.name, self.buf = None, None, b""

    def start(self, seat, config, seed):
        """Returns (ms, error). An error means the bot cannot play this session."""
        if self.backend == "docker":
            self.name = f"aceofalgo-{uuid.uuid4().hex[:12]}"
            cmd, env = docker_command(self.name), None
        elif self.backend == "process":
            root = str(pathlib.Path(__file__).resolve().parents[2])
            cmd = [sys.executable, "-m", "aceofalgo.sandbox.host"]
            env = {"PYTHONPATH": root, "OMP_NUM_THREADS": "1", "OPENBLAS_NUM_THREADS": "1"}
        else:
            raise ValueError(f"unknown backend {self.backend!r}")
        # Its own session, so Ctrl+C on the worker does not stop bots in the middle of a match.
        self.proc = subprocess.Popen(cmd, start_new_session=True, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                     stderr=subprocess.DEVNULL, env=env, bufsize=0)
        hello = self._read(START_S)
        if not hello or hello[0] != "ready":
            self.stop()
            raise SandboxError("the sandbox did not start")
        if hello[1] != wire.engine_hash():
            self.stop()
            raise SandboxError("the sandbox has another version of the library; build its image again")
        answer, ms, error = self._ask("reset", self.source, seat, config, seed, wait_ms=RESET_MS)
        if error:
            self.stop()
        return ms, error

    def act(self, obs):
        """Returns (answer or None, ms, error)."""
        return self._ask("act", obs)

    def hand_end(self, result):
        _, ms, error = self._ask("end", result)
        return ms, error

    @property
    def alive(self):
        return self.proc is not None

    def _ask(self, *message, wait_ms=SILENT_MS):
        """Sends one message and waits. A silent or broken bot is stopped."""
        if not self.alive:
            return None, 0.0, "stopped earlier in this session"
        start = time.perf_counter()
        try:
            self.proc.stdin.write(wire.dumps(*message))
            reply = self._read(wait_ms / 1000)
        except (OSError, ValueError):
            reply = None
        ms = (time.perf_counter() - start) * 1000
        try:
            answer, own_ms, error = reply
            own_ms = float(own_ms)
        except (TypeError, ValueError):
            self.stop()
            what = f"no answer within {wait_ms / 1000:g} s" if ms >= wait_ms * 0.98 else "the bot’s process ended"
            return None, ms, f"{what}; it folds until the session ends"
        # The hand-end limit is short, so it uses the time measured next to the bot,
        # unless the wall clock shows that number can't be right.
        if message[0] == "end" and ms < 100:
            ms = own_ms
        return answer, ms, error if error is None else str(error)[:300]

    def _read(self, timeout_s):
        """One message, or None when the time runs out, the pipe closes or the text is not JSON."""
        fd = self.proc.stdout.fileno()
        deadline = time.perf_counter() + timeout_s
        while b"\n" not in self.buf:
            left = deadline - time.perf_counter()
            if left <= 0 or len(self.buf) > MAX_LINE or not select.select([fd], [], [], left)[0]:
                return None
            chunk = os.read(fd, MAX_LINE)
            if not chunk:
                return None
            self.buf += chunk
        line, self.buf = self.buf.split(b"\n", 1)
        try:
            return json.loads(line)
        except ValueError:
            return None

    def stop(self):
        if not self.proc:
            return
        proc, self.proc = self.proc, None
        if self.name:
            # Killing the docker command alone would leave the container running.
            subprocess.run(["docker", "kill", self.name], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False)
        proc.kill()
        proc.stdin.close()
        proc.stdout.close()
        proc.wait()
