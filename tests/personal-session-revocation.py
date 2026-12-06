"""Isolated synthetic single-user session revocation and restart test."""
import http.cookiejar
import json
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

def request(path, method="GET", data=None, cookie=None, origin=None, sync_token=None, json_data=None):
    headers = {}
    if cookie:
        headers["Cookie"] = cookie
    if origin:
        headers["Origin"] = origin
    if sync_token:
        headers["X-LifeOS-Token"] = sync_token
    if json_data is not None:
        data = json.dumps(json_data).encode()
        headers["Content-Type"] = "application/json"
    if data is not None and json_data is None:
        data = urllib.parse.urlencode(data).encode()
        headers["Content-Type"] = "application/x-www-form-urlencoded"
    req = urllib.request.Request(base + path, data=data, headers=headers, method=method)
    try:
        response = opener.open(req, timeout=25)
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
    db_path = os.path.join(directory,"synthetic.sqlite3")
    pg_url = os.environ.get("LIFEOS_SYNTHETIC_SESSION_PG_URL", "")
    if pg_url:
        parsed = urllib.parse.urlparse(pg_url)
        if os.environ.get("LIFEOS_SESSION_SYNTHETIC_ONLY") != "1" or parsed.hostname not in ("127.0.0.1","localhost") or parsed.path != "/lifeos_session_synthetic":
            raise AssertionError("Only the explicitly selected disposable local PostgreSQL database may be used")
    env = dict(os.environ, PORT=str(port), LIFEOS_DB=db_path,
               LIFEOS_DATABASE_URL=pg_url, LIFEOS_USERNAME=username, LIFEOS_PASSWORD=password,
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
        workspace={"version":1,"sessions":[],"events":[],"todos":[{"id":"synthetic-session-test","name":"Synthetic"}]}
        assert request("/api/state","PUT",cookie=second,sync_token=token,json_data={"revision":0,"data":workspace})[0] == 200
        # A rejected cross-origin request must not revoke the legitimate session.
        assert request("/logout","POST",{},cookie=first,origin="https://attacker.invalid")[0] == 403
        assert request("/",cookie=first)[0] == 200
        _, page, _ = request("/logout")
        csrf = re.search(r'name="csrf" value="([^"]+)"',page).group(1)
        assert request("/logout","POST",{"csrf":csrf},cookie=first,origin=base)[0] == 303
        assert request("/",cookie=first)[0] == 303, "A signed-out session must not be replayable"
        assert request("/api/state",cookie=first,sync_token=token)[0] == 401, "A revoked session cannot access workspace data"
        assert request("/",cookie=first+"x")[0] == 303, "A tampered session must be rejected"
        assert request("/",cookie=second)[0] == 200, "Signing out one browser must not revoke the other"
        stop()
        start()
        assert request("/",cookie=first)[0] == 303, "Revocation must survive a server restart"
        assert request("/",cookie=second)[0] == 200
        status, saved, _ = request("/api/state",cookie=second,sync_token=token)
        assert status == 200 and json.loads(saved)["data"] == workspace, "Session revocation must preserve workspace data"
        def check_unavailable():
            assert request("/",cookie=second)[0] == 503, "Unverifiable sessions must fail closed"
            _, page, _ = request("/logout")
            csrf = re.search(r'name="csrf" value="([^"]+)"',page).group(1)
            assert request("/logout","POST",{"csrf":csrf},cookie=second,origin=base)[0] == 503, "A failed revocation cannot claim successful sign-out"
            _, login_page, _ = request("/login")
            login_csrf = re.search(r'name="csrf" value="([^"]+)"',login_page).group(1)
            status, _, headers = request("/login","POST",{"username":username,"password":password,"csrf":login_csrf},origin=base)
            assert status == 503 and "Set-Cookie" not in headers, "A failed session store cannot issue a new session"
        if not pg_url:
            # This chmod affects only this test's newly created SQLite file.
            os.chmod(db_path, 0)
            try:
                check_unavailable()
            finally:
                os.chmod(db_path, 0o600)
        else:
            # Pause only the explicitly selected disposable GitHub service.
            container = os.environ.get("LIFEOS_SYNTHETIC_PG_CONTAINER_ID","")
            if os.environ.get("GITHUB_ACTIONS") != "true" or not re.fullmatch(r"[a-f0-9]{12,64}",container):
                raise AssertionError("A disposable GitHub PostgreSQL service is required for outage testing")
            info = subprocess.run(["docker","inspect","--format","{{.Config.Image}}",container],check=True,capture_output=True,text=True)
            if info.stdout.strip() != "postgres:16":
                raise AssertionError("Unexpected synthetic database service image")
            subprocess.run(["docker","pause",container],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            try:
                check_unavailable()
            finally:
                subprocess.run(["docker","unpause",container],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        assert request("/",cookie=second)[0] == 200, "A failed revocation must not falsely revoke the session"
        stop()
        password = "synthetic-only-rotated-password"
        env["LIFEOS_PASSWORD"] = password
        start()
        assert request("/",cookie=second)[0] == 303, "Password rotation must invalidate previous browser sessions"
        rotated = login()
        status, saved, _ = request("/api/state",cookie=rotated,sync_token=token)
        assert status == 200 and json.loads(saved)["data"] == workspace, "Password rotation must preserve synthetic workspace data"
        print("PASS: synthetic sign-out, restart, password rotation, outage, workspace preservation and CSRF")
    finally:
        if proc and proc.poll() is None:
            stop()
