"""Isolated synthetic single-user session revocation and restart test."""
import http.cookiejar
import os
import re
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

opener = urllib.request.build_opener(NoRedirect())
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
base = "http://127.0.0.1:" + str(port)
username, password, token = "synthetic-only-user", "synthetic-only-password", "synthetic-only-token"
proc = None

def request(path, method="GET", data=None, cookie=None, origin=None):
    headers = {}
    if cookie:
        headers["Cookie"] = cookie
    if origin:
        headers["Origin"] = origin
    if data is not None:
        data = urllib.parse.urlencode(data).encode()
        headers["Content-Type"] = "application/x-www-form-urlencoded"
    req = urllib.request.Request(base + path, data=data, headers=headers, method=method)
    try:
        response = opener.open(req, timeout=10)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        return response.status, response.read().decode("utf-8"), response.headers

def ready():
    for _ in range(100):
        if proc.poll() is not None:
            raise AssertionError("Synthetic server exited")
        try:
            if request("/healthz")[0] == 200:
                return
        except OSError:
            time.sleep(.1)
    raise AssertionError("Synthetic server did not start")

def login():
    status, page, _ = request("/login")
    assert status == 200
    csrf = re.search(r'name="csrf" value="([^"]+)"', page).group(1)
    status, _, headers = request("/login", "POST", {"username":username,"password":password,"csrf":csrf}, origin=base)
    assert status == 303
    return headers["Set-Cookie"].split(";",1)[0]

with tempfile.TemporaryDirectory(prefix="lifeos-synthetic-session-") as directory:
    env = dict(os.environ, PORT=str(port), LIFEOS_DB=os.path.join(directory,"synthetic.sqlite3"),
               LIFEOS_DATABASE_URL="", LIFEOS_USERNAME=username, LIFEOS_PASSWORD=password,
               LIFEOS_TOKEN=token, LIFEOS_ACCOUNT_API_ENABLED="0", LIFEOS_BETA_ACCOUNT_ENABLED="0",
               PYTHONDONTWRITEBYTECODE="1")
    def start():
        global proc
        proc = subprocess.Popen([sys.executable,"server.py"],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        ready()
    def stop():
        proc.terminate()
        try:
            proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()
    try:
        start()
        first, second = login(), login()
        assert first != second
        assert request("/",cookie=first)[0] == 200
        assert request("/",cookie=second)[0] == 200
        # A rejected cross-origin request must not revoke the legitimate session.
        assert request("/logout","POST",{},cookie=first,origin="https://attacker.invalid")[0] == 403
        assert request("/",cookie=first)[0] == 200
        _, page, _ = request("/logout")
        csrf = re.search(r'name="csrf" value="([^"]+)"',page).group(1)
        assert request("/logout","POST",{"csrf":csrf},cookie=first,origin=base)[0] == 303
        assert request("/",cookie=first)[0] == 303, "A signed-out session must not be replayable"
        assert request("/",cookie=second)[0] == 200, "Signing out one browser must not revoke the other"
        stop()
        start()
        assert request("/",cookie=first)[0] == 303, "Revocation must survive a server restart"
        assert request("/",cookie=second)[0] == 200
        print("PASS: synthetic sign-out revokes one session across restart and rejects CSRF")
    finally:
        if proc and proc.poll() is None:
            stop()
