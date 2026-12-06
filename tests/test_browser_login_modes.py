"""Exercise personal and synthetic login copy against disposable local servers."""
import http.client
import os
import re
import socket
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parents[1]
USER = "synthetic-user"
PASSWORD = "synthetic-password-ä"
TOKEN = "synthetic-token-for-local-test"

def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]

def request(port, path, method="GET", body=None, headers=None):
    connection = http.client.HTTPConnection("127.0.0.1", port, timeout=3)
    try:
        connection.request(method, path, body=body, headers=headers or {})
        response = connection.getresponse()
        return response.status, dict(response.getheaders()), response.read().decode("utf-8")
    finally:
        connection.close()

def csrf(page):
    match = re.search(r'name="csrf" value="([^"]+)"', page)
    if not match:
        raise AssertionError("Expected protected form")
    return match.group(1)

class LoginModeTest(unittest.TestCase):
    def exercise(self, synthetic):
        with tempfile.TemporaryDirectory(prefix="lifeos-login-mode-") as tmp:
            port = free_port()
            env = {"PATH": os.defpath, "LANG": "C.UTF-8", "PYTHONDONTWRITEBYTECODE": "1",
                   "PYTHONUNBUFFERED": "1", "PORT": str(port), "TMPDIR": tmp, "LIFEOS_ACCOUNT_API_ENABLED": "0",
                   "LIFEOS_BETA_ACCOUNT_ENABLED": "0", "LIFEOS_DB": str(Path(tmp) / "db.sqlite3")}
            if synthetic:
                env.update({"LIFEOS_DEMO_USERNAME": USER, "LIFEOS_DEMO_PASSWORD": PASSWORD,
                            "LIFEOS_DEMO_TOKEN": TOKEN, "LIFEOS_SYNTHETIC_PREVIEW": "0"})
                command = ["scripts/run_synthetic_preview.py"]
            else:
                env.update({"LIFEOS_USERNAME": USER, "LIFEOS_PASSWORD": PASSWORD, "LIFEOS_TOKEN": TOKEN})
                command = ["server.py"]
            process = subprocess.Popen([sys.executable, "-u", *command], cwd=ROOT, env=env,
                                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            try:
                for _ in range(100):
                    if process.poll() is not None:
                        self.fail("Disposable application exited before login became available")
                    try:
                        status, _, page = request(port, "/login")
                        if status == 200:
                            break
                    except OSError:
                        pass
                    time.sleep(.05)
                else:
                    self.fail("Disposable application did not start")
                expected = "Synthetic test Preview" if synthetic else "Sign in to LifeOS"
                self.assertIn(expected, page)
                self.assertEqual("Do not enter your personal LifeOS credentials" in page, synthetic)
                self.assertEqual("may reset when the service sleeps or restarts" in page, synthetic)
                origin = "http://127.0.0.1:" + str(port)
                def post(path, fields, cookie=""):
                    payload = urlencode(fields).encode()
                    headers = {"Content-Type": "application/x-www-form-urlencoded", "Origin": origin}
                    if cookie:
                        headers["Cookie"] = cookie
                    return request(port, path, "POST", payload, headers)
                status, _, rejected = post("/login", {"username": USER, "password": "incorrect", "csrf": csrf(page)})
                self.assertEqual(status, 401)
                self.assertIn(expected, rejected)
                self.assertIn("Credentials not accepted", rejected)
                status, headers, _ = post("/login", {"username": USER, "password": PASSWORD, "csrf": csrf(page)})
                self.assertEqual(status, 303)
                cookie = headers["Set-Cookie"].split(";", 1)[0]
                self.assertIn("HttpOnly", headers["Set-Cookie"])
                self.assertIn("SameSite=Strict", headers["Set-Cookie"])
                status, _, logout = request(port, "/logout", headers={"Cookie": cookie})
                self.assertEqual(status, 200)
                self.assertEqual("Test records may reset" in logout, synthetic)
                status, _, _ = post("/logout", {"csrf": csrf(logout)}, cookie)
                self.assertEqual(status, 303)
                status, _, _ = request(port, "/", headers={"Cookie": cookie})
                self.assertEqual(status, 303, "A signed-out session must not reopen the workspace")
                status, _, signed_out = request(port, "/login?logged_out=1")
                self.assertEqual(status, 200)
                self.assertIn("You are signed out", signed_out)
                self.assertEqual("Synthetic test records may reset" in signed_out, synthetic)
            finally:
                process.terminate()
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait(timeout=5)

    def test_personal_server(self):
        self.exercise(False)

    def test_separate_synthetic_launcher(self):
        self.exercise(True)

if __name__ == "__main__":
    unittest.main()
