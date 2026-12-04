#!/usr/bin/env python3
"""Read-only, state-only snapshot for the authorised synthetic service or loopback."""
import base64
import hashlib
import json
import os
from pathlib import Path
import sys
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

HOSTED = "https://lifeos-synthetic-testing-preview.onrender.com"
origin = os.environ.get("LIFEOS_SYNTHETIC_TEST_ORIGIN", HOSTED)
parts = urlsplit(origin)
local = (parts.scheme == "http" and parts.hostname == "127.0.0.1"
         and parts.port and parts.path in ("", "/") and not parts.query
         and not parts.fragment and parts.username is None and parts.password is None)
if origin != HOSTED and not local:
    raise SystemExit("Refusing a target outside the synthetic service or explicit loopback")
origin = origin.rstrip("/")
credential_path = Path(os.environ["LIFEOS_SYNTHETIC_CREDENTIALS_FILE"])
destination_dir = Path(os.environ["LIFEOS_SYNTHETIC_SNAPSHOT_DIR"])
credentials = json.loads(credential_path.read_text(encoding="utf-8"))
if not all(isinstance(credentials.get(k), str) and credentials[k] for k in ("username", "password", "token")):
    raise SystemExit("Synthetic credential file is incomplete")
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise RuntimeError("Unexpected redirect; refusing to forward synthetic credentials")
opener = build_opener(NoRedirect)
def read(path, headers=None, limit=4 * 1024 * 1024):
    req = Request(origin + path, headers=headers or {}, method="GET")
    with opener.open(req, timeout=60) as response:
        if response.status != 200:
            raise RuntimeError("Unexpected HTTP status")
        body = response.read(limit + 1)
        if len(body) > limit:
            raise RuntimeError("Response exceeds snapshot safety limit")
        return body
try:
    health = json.loads(read("/healthz", limit=16384))
    if health.get("status") != "ok":
        raise RuntimeError("Synthetic health check did not report ok")
    login = read("/login", limit=131072).decode("utf-8")
    if "Do not enter your personal LifeOS credentials" not in login:
        raise RuntimeError("Synthetic-only login warning missing")
    basic = base64.b64encode((credentials["username"] + ":" + credentials["password"]).encode()).decode()
    raw = read("/api/state", {"Authorization": "Basic " + basic,
                              "X-LifeOS-Token": credentials["token"]})
    data = json.loads(raw)
    if not isinstance(data, dict) or set(data) != {"revision", "data"}:
        raise RuntimeError("Unexpected synthetic state shape")
    if not isinstance(data["revision"], int) or data["revision"] < 0:
        raise RuntimeError("Invalid synthetic revision")
    if data["data"] is not None and (not isinstance(data["data"], dict) or data["data"].get("version") != 1):
        raise RuntimeError("Unexpected synthetic workspace version")
    if not destination_dir.is_dir():
        raise RuntimeError("Snapshot directory does not exist")
    from datetime import datetime, timezone
    import secrets
    name = "lifeos-synthetic-state-" + datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ") + "-" + secrets.token_hex(6) + ".json"
    dest = destination_dir / name
    fd = os.open(dest, os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_NOFOLLOW", 0), 0o600)
    with os.fdopen(fd, "wb") as output:
        output.write(raw)
        output.flush()
        os.fsync(output.fileno())
    print("Synthetic state-only snapshot:", dest)
    print("Bytes:", len(raw), "SHA-256:", hashlib.sha256(raw).hexdigest())
    print("It does not include preferences, calendar audit, authorization, browser-local data or personal records.")
except Exception as exc:
    print("Synthetic snapshot failed:", type(exc).__name__, str(exc), file=sys.stderr)
    sys.exit(1)
