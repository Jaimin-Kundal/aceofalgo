"""The match worker against a pretend website."""

import json
import pathlib
import sys
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

ROOT = pathlib.Path(__file__).parent.parent
sys.path.insert(0, str(ROOT / "worker"))
import worker  # noqa: E402

GOOD = (ROOT / "examples/my_bot.py").read_text()
TOKEN = "secret" * 8


@pytest.fixture
def site():
    """Hands out the jobs in `jobs` and keeps what the worker reports in `said`."""
    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            s = self.server
            status, answer = 200, {"saved": True, "mine": True}
            if self.headers["Authorization"] != f"Bearer {TOKEN}":
                status, answer = 401, {"error": "no"}
            elif s.broken:
                s.broken -= 1
                status, answer = 500, {}
            elif body["do"] == "claim":
                answer = {"job": s.jobs.pop(0) if s.jobs else None}
            elif body["do"] == "file":
                status, answer = (200, {"source": s.files[body["version"]]}) if body["version"] in s.files else (404, {})
            else:
                s.said.append(body)
            data = json.dumps(answer).encode()
            self.send_response(status)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, *_):
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    server.jobs, server.said, server.broken = [], [], 0
    server.files = {"a-v1": GOOD, "b-v1": "import os\n"}
    threading.Thread(target=server.serve_forever, daemon=True).start()
    server.url = f"http://127.0.0.1:{server.server_port}"
    yield server
    server.shutdown()


@pytest.fixture(autouse=True)
def quick(monkeypatch):
    monkeypatch.setattr(worker, "RETRY_S", 0)
    monkeypatch.setattr(worker.time, "sleep", lambda _: None)


def work(site):
    worker.loop(worker.Site(site.url, TOKEN, "test"), "process", threading.Event(), once=True)
    return site.said


def test_checks_uploads(site):
    site.jobs = [{"id": "c1", "kind": "check", "version": "a-v1"}, {"id": "c2", "kind": "check", "version": "b-v1"}]
    good, bad = work(site)
    assert good["do"] == "checked" and good["result"]["ok"] and good["job"] == "c1"
    assert not bad["result"]["ok"] and "import os" in " ".join(p["text"] for p in bad["result"]["problems"])


def test_plays_a_table_the_website_accepts(site):
    seats = [{"version": "a-v1"}, *({"house": h} for h in ("shark", "rock", "maniac", "station", "random"))]
    site.jobs = [{"id": "m1", "kind": "match", "seats": seats}]
    site.broken = 0
    [said] = work(site)
    r = said["result"]
    assert said["do"] == "played" and len(r["hands"]) == 600 and all(len(h) == 7 for h in r["hands"])
    assert [len(s) for s in r["bbBySession"]] == [6] * 6 and abs(sum(map(sum, r["bbBySession"]))) < 1e-6
    assert len(r["reports"]) == 6 and set(r["reports"][0]) == {"decisions", "strikes", "slowestMs", "lostSessions", "outAt", "errors"}


def test_hands_back_what_it_cannot_do_and_carries_on(site):
    site.jobs = [{"id": "c9", "kind": "check", "version": "missing"}, {"id": "c1", "kind": "check", "version": "a-v1"}]
    failed, good = work(site)
    assert failed["do"] == "failed" and failed["job"] == "c9" and good["result"]["ok"]


def test_a_short_outage_does_not_lose_a_result(site):
    s = worker.Site(site.url, TOKEN, "test")
    site.broken = 3
    assert s.tell("played", job="m1", result={})["saved"]
    with pytest.raises(worker.Refused):
        worker.Site(site.url, "wrong", "test").tell("played", job="m1", result={})


@pytest.mark.parametrize("url,args,words", [
    ("https://example.org", ["--backend", "process"], "Without Docker"),
    ("http://example.org", [], "https://"),
])
def test_refuses_unsafe_settings(monkeypatch, url, args, words):
    monkeypatch.setenv("SITE_URL", url)
    monkeypatch.setenv("WORKER_TOKEN", TOKEN)
    monkeypatch.setattr(sys, "argv", ["worker.py", *args])
    with pytest.raises(SystemExit, match=words):
        worker.main()


def test_a_broken_sandbox_is_not_the_bots_fault(site, monkeypatch):
    def broken(_):
        raise worker.SandboxError("Docker stopped")
    monkeypatch.setattr(worker, "check_sandbox", broken)
    site.jobs = [{"id": "c2", "kind": "check", "version": "b-v1"}]
    [said] = work(site)
    assert said["do"] == "failed" and "Docker stopped" in said["error"]


def test_the_first_start_on_one_computer_finds_the_secret(site, monkeypatch, tmp_path):
    monkeypatch.delenv("WORKER_TOKEN", raising=False)
    monkeypatch.setenv("LEAGUE_DATA_DIR", str(tmp_path / "data"))
    with pytest.raises(SystemExit, match="Start it first"):
        worker.find_token("http://127.0.0.1:9", True)
    ask = worker.Site.ask

    def first_question(self, do, **more):       # the real website makes the file when a worker first asks
        (tmp_path / "data").mkdir()
        (tmp_path / "data/worker-token").write_text(TOKEN)
        return ask(self, do, **more)
    monkeypatch.setattr(worker.Site, "ask", first_question)
    assert worker.find_token(site.url, True) == TOKEN
