"""The match worker: checks uploaded bots and plays the league's tables.

It asks the website for work, runs every player's bot in the Docker sandbox and
sends the results back. It only makes outgoing calls and never gets database keys.

    python worker/worker.py              # needs Docker and the sandbox image
    python worker/worker.py --jobs 3     # three matches side by side

Settings, as environment variables:
    SITE_URL       the website, by default http://localhost:3000
    WORKER_TOKEN   the same secret as on the website. When both run on one
                   computer it is found in web/.data/worker-token
    WORKER_NAME    shown in the admin panel, by default this computer's name
"""

import argparse
import functools
import json
import logging
import multiprocessing
import os
import pathlib
import signal
import socket
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from aceofalgo.cli import validate  # noqa: E402
from aceofalgo.engine import Config  # noqa: E402
from aceofalgo.match import house_entry, play_match, sandbox_entry  # noqa: E402
from aceofalgo.sandbox import SandboxedBot, SandboxError  # noqa: E402
from aceofalgo.sandbox.wire import engine_hash  # noqa: E402

IDLE_S = 5              # between questions when there is no work
RETRY_S = 15            # after the website could not be reached
ALIVE_S = 30            # how often a busy worker says it is still there
log = logging.getLogger("worker")


class Refused(Exception):
    """The website said no; trying the same thing again will not help."""

    def __init__(self, status, text):
        super().__init__(f"{status}: {text}")
        self.status = status


class Site:
    def __init__(self, url, token, name):
        self.url, self.token, self.name = url.rstrip("/") + "/api/worker", token, name

    def ask(self, do, **more):
        body = json.dumps({"do": do, "worker": self.name, "engine": engine_hash(), **more}).encode()
        req = urllib.request.Request(self.url, body, {"Content-Type": "application/json", "Authorization": f"Bearer {self.token}"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            text = e.read(500).decode("utf-8", "replace")
            if e.code >= 500 or e.code == 429:
                raise OSError(f"the website answered {e.code}") from e
            raise Refused(e.code, text) from e

    def tell(self, do, **more):
        """Reports a result. A finished match is worth a few tries."""
        for wait in (2, 5, 15, 30, None):
            try:
                return self.ask(do, **more)
            except (OSError, ValueError) as e:
                if wait is None:
                    raise
                log.warning("could not report (%s); again in %d s", e, wait)
                time.sleep(wait)


class Alive(threading.Thread):
    """Keeps a job ours while it runs."""

    def __init__(self, site, job):
        super().__init__(daemon=True)
        self.site, self.job, self.done = site, job, threading.Event()

    def run(self):
        while not self.done.wait(ALIVE_S):
            try:
                self.site.ask("alive", job=self.job)
            except (OSError, ValueError, Refused) as e:
                log.warning("could not report being alive: %s", e)

    def __enter__(self):
        self.start()
        return self

    def __exit__(self, *_):
        self.done.set()


def fetcher(site):
    """Players' files by version. A version never changes, so the latest ones are kept."""
    @functools.lru_cache(maxsize=64)
    def fetch(version):
        return site.ask("file", version=version)["source"]
    return fetch


def do_job(site, fetch, job, backend):
    if job["kind"] == "check":
        r = validate(fetch(job["version"]), backend)
        if not r["ok"]:
            check_sandbox(backend)      # never blame a bot for Docker's trouble
        site.tell("checked", job=job["id"], result=r)
        return f"{job['version']} {'passed' if r['ok'] else 'was rejected'}"
    entries = [house_entry(s["house"]) if "house" in s else sandbox_entry(fetch(s["version"]), s["version"], backend) for s in job["seats"]]
    r = play_match(entries)
    if any(x and x["lostSessions"] for x in r["reports"]):
        check_sandbox(backend)
    keep = ("bbBySession", "hands", "totalPot", "reports")
    answer = site.tell("played", job=job["id"], result={k: r[k] for k in keep})
    return "saved" if answer["saved"] else "finished, but the website no longer needs it"


def loop(site, backend, stop, once=False):
    fetch = fetcher(site)
    while not stop.is_set():
        try:
            job = site.ask("claim")["job"]
        except Exception as e:  # noqa: BLE001 - an odd answer must not end the worker
            log.error("no work: %s", e)
            stop.wait(RETRY_S * (4 if isinstance(e, Refused) else 1))
            continue
        if not job:
            if once:
                return
            stop.wait(IDLE_S)
            continue
        start = time.time()
        log.info("%s started", job["id"])
        try:
            with Alive(site, job["id"]):
                said = do_job(site, fetch, job, backend)
            log.info("%s: %s (%.0f s)", job["id"], said, time.time() - start)
        except Exception as e:  # noqa: BLE001 - whatever broke, the job goes back and the worker lives on
            log.exception("%s failed", job["id"])
            try:
                site.tell("failed", job=job["id"], error=f"{type(e).__name__}: {e}"[:300])
            except (OSError, ValueError, Refused):
                log.error("could not hand the job back; the website takes it back by itself in a few minutes")
            stop.wait(RETRY_S)


def find_token(url, local):
    """The secret from the settings, or on one computer from the file the website makes when first asked."""
    token = read_token()
    if not token and local:
        try:
            Site(url, "", "new").ask("claim")
        except Refused:
            token = read_token()
        except (OSError, ValueError) as e:
            sys.exit(f"The website at {url} does not answer ({e}). Start it first, then run this again.")
    return token


def read_token():
    token = os.environ.get("WORKER_TOKEN")
    file = pathlib.Path(os.environ.get("LEAGUE_DATA_DIR") or ROOT / "web/.data") / "worker-token"
    if not token and file.exists():
        token = file.read_text().strip()
    return token


def check_sandbox(backend):
    """Starts one harmless bot, so a missing or outdated image is noticed before any work is taken."""
    bot = SandboxedBot("class Bot:\n def reset(self, *a): pass\n", backend)
    try:
        error = bot.start(0, Config(), 1)[1]
    finally:
        bot.stop()
    if error:
        raise SandboxError(error)


def run(number, args, url, token):
    name = os.environ.get("WORKER_NAME") or socket.gethostname()
    stop = threading.Event()
    for s in (signal.SIGINT, signal.SIGTERM):       # finish the current job, then leave
        signal.signal(s, lambda *_: stop.set())
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(message)s")
    site = Site(url, token, f"{name}-{number}" if args.jobs > 1 else name)
    global log
    log = logging.getLogger(site.name)
    log.info("asking %s for work, engine %s", url, engine_hash())
    loop(site, args.backend, stop, args.once)
    log.info("stopped")


def main():
    p = argparse.ArgumentParser(description="Checks uploaded bots and plays the league's tables.")
    p.add_argument("--jobs", type=int, default=1, help="matches to play side by side; about one per two CPU cores")
    p.add_argument("--once", action="store_true", help="stop when there is no more work")
    p.add_argument("--backend", choices=["docker", "process"], default="docker",
                   help="'process' has no protection at all: only for your own bots on your own computer")
    args = p.parse_args()
    url = os.environ.get("SITE_URL") or "http://localhost:3000"
    host = urllib.parse.urlparse(url).hostname
    if args.backend == "process" and host not in ("localhost", "127.0.0.1"):
        sys.exit("Without Docker, bots could read everything on this computer. That is only allowed with a website on this computer.")
    if not url.startswith("https://") and host not in ("localhost", "127.0.0.1"):
        sys.exit("SITE_URL must start with https://, or the secret could be read on the way.")
    token = find_token(url, host in ("localhost", "127.0.0.1"))
    if not token:
        sys.exit("Set WORKER_TOKEN to the same secret, 32 or more characters, here and on the website.")
    try:
        check_sandbox(args.backend)
    except (SandboxError, OSError) as e:
        sys.exit(f"The sandbox does not work: {e}\nIs Docker running? Build the image with:\n  docker build -f docker/Dockerfile -t aceofalgo-sandbox .")
    if args.jobs == 1:
        return run(1, args, url, token)
    team = [multiprocessing.Process(target=run, args=(i + 1, args, url, token)) for i in range(args.jobs)]
    for t in team:
        t.start()
    for s in (signal.SIGINT, signal.SIGTERM):
        signal.signal(s, lambda *_: [t.terminate() for t in team])
    for t in team:
        t.join()
    sys.exit(max(abs(t.exitcode or 0) for t in team))


if __name__ == "__main__":
    main()
