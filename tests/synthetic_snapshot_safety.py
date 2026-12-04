"""Read-only synthetic snapshot safety; never contacts a real hosted service."""
import base64
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import secrets
import socket
import stat
import subprocess
import tempfile
import threading
import time
import unittest
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "synthetic_state_snapshot.py"

class SnapshotSafety(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory = Path(tempfile.mkdtemp(prefix="lifeos-snapshot-safety-"))
        cls.credentials = {key: secrets.token_urlsafe(24) for key in ("username", "password", "token")}
        cls.credential_file = cls.directory / "credentials.json"
        fd = os.open(cls.credential_file, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w") as output:
            json.dump(cls.credentials, output)
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            cls.port = sock.getsockname()[1]
        cls.origin = "http://127.0.0.1:" + str(cls.port)
        cls.environment = os.environ.copy()
        for key in ("DATABASE_URL", "LIFEOS_DATABASE_URL", "LIFEOS_ACCOUNT_DB_PATH"):
            cls.environment.pop(key, None)
        cls.environment.update({
            "LIFEOS_DB": str(cls.directory / "disposable.sqlite3"),
            "LIFEOS_USERNAME": cls.credentials["username"],
            "LIFEOS_PASSWORD": cls.credentials["password"],
            "LIFEOS_TOKEN": cls.credentials["token"],
            "PORT": str(cls.port), "NO_PROXY": "127.0.0.1,localhost",
            "LIFEOS_SYNTHETIC_TEST_ORIGIN": cls.origin,
            "LIFEOS_SYNTHETIC_CREDENTIALS_FILE": str(cls.credential_file),
            "LIFEOS_SYNTHETIC_SNAPSHOT_DIR": str(cls.directory),
        })
        cls.server = subprocess.Popen(
            ["python3", "server.py"], cwd=ROOT, env=cls.environment,
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            for _ in range(100):
                if cls.server.poll() is not None:
                    raise RuntimeError("Disposable synthetic server exited early")
                try:
                    with urllib.request.urlopen(cls.origin + "/healthz", timeout=1) as response:
                        if response.status == 200:
                            break
                except OSError:
                    time.sleep(.1)
            else:
                raise RuntimeError("Disposable synthetic server did not start")
        except Exception:
            cls.server.terminate()
            cls.server.wait(timeout=5)
            raise

    @classmethod
    def tearDownClass(cls):
        cls.server.terminate()
        try:
            cls.server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            cls.server.kill()
            cls.server.wait()

    def run_snapshot(self, **overrides):
        env = self.environment.copy()
        env.update(overrides)
        return subprocess.run(["python3", str(SCRIPT)], env=env, text=True,
                              capture_output=True, timeout=20)

    def snapshots(self):
        return set(self.directory.glob("lifeos-synthetic-state-*.json"))

    def get_server_state(self):
        basic = base64.b64encode(
            (self.credentials["username"] + ":" + self.credentials["password"]).encode()).decode()
        request = urllib.request.Request(self.origin + "/api/state", headers={
            "Authorization": "Basic " + basic, "X-LifeOS-Token": self.credentials["token"]})
        with urllib.request.urlopen(request, timeout=5) as response:
            return response.read()

    def test_snapshot_matches_server_without_writing_and_is_private(self):
        before = self.get_server_state()
        prior = self.snapshots()
        result = self.run_snapshot()
        self.assertEqual(result.returncode, 0, result.stderr)
        created = self.snapshots() - prior
        self.assertEqual(len(created), 1)
        snapshot = created.pop()
        self.assertEqual(stat.S_IMODE(snapshot.stat().st_mode), 0o600)
        self.assertEqual(snapshot.read_bytes(), before)
        self.assertEqual(self.get_server_state(), before)
        self.assertIn("state-only", result.stdout)

    def test_original_preview_target_refused_without_network(self):
        # Dead proxies prevent any accidental external request if this guard regresses.
        prior = self.snapshots()
        result = self.run_snapshot(
            LIFEOS_SYNTHETIC_TEST_ORIGIN="https://lifeos-today-aplus-preview.onrender.com",
            HTTPS_PROXY="http://127.0.0.1:1", HTTP_PROXY="http://127.0.0.1:1",
            https_proxy="http://127.0.0.1:1", http_proxy="http://127.0.0.1:1",
            NO_PROXY="", no_proxy="")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Refusing a target", result.stderr)
        self.assertEqual(self.snapshots(), prior)

    def test_fail_closed_without_writes_or_forwarding(self):
        state = {"mode": None, "api": 0, "redirect_target": 0}
        class Stub(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass
            def do_GET(self):
                if self.path == "/healthz":
                    body, status = b'{"status":"ok"}', 200
                elif self.path == "/login":
                    body = (b"no warning" if state["mode"] == "missing-warning"
                            else b"Do not enter your personal LifeOS credentials")
                    status = 200
                elif self.path == "/api/state":
                    state["api"] += 1
                    if state["mode"] == "redirect":
                        self.send_response(302)
                        self.send_header("Location", "http://127.0.0.1:" + str(other.server_port) + "/stolen")
                        self.end_headers()
                        return
                    if state["mode"] == "unauthorized":
                        body, status = b'{"error":"no"}', 401
                    else:
                        body, status = b"x" * (4 * 1024 * 1024 + 1), 200
                else:
                    state["redirect_target"] += 1
                    body, status = b"no", 200
                self.send_response(status)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                try:
                    self.wfile.write(body)
                except (BrokenPipeError, ConnectionResetError):
                    pass
        server = ThreadingHTTPServer(("127.0.0.1", 0), Stub)
        other = ThreadingHTTPServer(("127.0.0.1", 0), Stub)
        for instance in (server, other):
            threading.Thread(target=instance.serve_forever, daemon=True).start()
        prior = self.snapshots()
        try:
            for mode, message in (("missing-warning", "warning missing"),
                                  ("unauthorized", "HTTPError"),
                                  ("redirect", "Unexpected redirect"),
                                  ("oversize", "exceeds snapshot safety limit")):
                with self.subTest(mode=mode):
                    state["mode"] = mode
                    previous_api = state["api"]
                    result = self.run_snapshot(
                        LIFEOS_SYNTHETIC_TEST_ORIGIN="http://127.0.0.1:" + str(server.server_port))
                    self.assertNotEqual(result.returncode, 0)
                    self.assertIn(message, result.stderr)
                    self.assertEqual(self.snapshots(), prior)
                    if mode == "missing-warning":
                        self.assertEqual(state["api"], previous_api)
                    if mode == "redirect":
                        self.assertEqual(state["redirect_target"], 0)
        finally:
            server.shutdown()
            other.shutdown()
            server.server_close()
            other.server_close()

if __name__ == "__main__":
    unittest.main(verbosity=2)
