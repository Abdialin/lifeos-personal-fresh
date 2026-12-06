"""Synthetic-only single-user login input regression."""
import base64
import http.cookiejar
import json
import os
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
origin = "http://127.0.0.1:" + str(port)
username = "synthetic-user"
password = "synthetic-påss-🔐"
token = "synthetic-test-token"
env = dict(os.environ, PORT=str(port), LIFEOS_DEMO_USERNAME=username,
           LIFEOS_DEMO_PASSWORD=password, LIFEOS_DEMO_TOKEN=token,
           PYTHONDONTWRITEBYTECODE="1")
proc = subprocess.Popen([sys.executable, "scripts/run_synthetic_preview.py"],
                        env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def get_status(req, opener=None):
    try:
        with (opener.open if opener else urllib.request.urlopen)(req, timeout=10) as response:
            return response.status, response.read()
    except urllib.error.HTTPError as error:
        return error.code, error.read()

try:
    for _ in range(100):
        if proc.poll() is not None:
            raise AssertionError("Synthetic server exited during startup")
        try:
            if get_status(origin + "/healthz")[0] == 200:
                break
        except OSError:
            time.sleep(.1)
    else:
        raise AssertionError("Synthetic server did not start")

    def login(user, secret, opener=None):
        data = urllib.parse.urlencode({"username":user, "password":secret}).encode()
        request = urllib.request.Request(origin + "/login", data=data,
                  headers={"Origin":origin,"Content-Type":"application/x-www-form-urlencoded"}, method="POST")
        return get_status(request, opener)

    assert login("sømebody", "incorrect")[0] == 401, "Unknown Unicode username must receive a normal rejection"
    assert login(username, "🔑 wrong")[0] == 401, "Wrong Unicode password must receive a normal rejection"

    # Invalid Basic credentials must not disconnect the request.
    basic = base64.b64encode(("synthetic-user:wrong-🔐").encode()).decode()
    status, page = get_status(urllib.request.Request(origin + "/", headers={"Authorization":"Basic "+basic}))
    assert status == 200 and b"Synthetic test Preview" in page

    jar = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
    status, page = login(username, password, opener)
    assert status == 200 and b"lifeosNavigation" in page, "Valid Unicode password must work"
    request = urllib.request.Request(origin + "/api/state", headers={"X-LifeOS-Token":"é"})
    assert get_status(request, opener)[0] == 401, "Invalid non-ASCII token must be rejected"
    request = urllib.request.Request(origin + "/api/state", headers={"X-LifeOS-Token":token})
    status, raw = get_status(request, opener)
    assert status == 200 and json.loads(raw)["revision"] == 0
    print("PASS: Unicode and invalid credential inputs receive safe responses; valid synthetic sign-in and state access work")
finally:
    proc.terminate()
    try:
        proc.wait(timeout=10)
    except subprocess.TimeoutExpired:
        proc.kill()
        proc.wait()
