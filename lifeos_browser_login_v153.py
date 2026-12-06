"""Private browser login for the existing single-user LifeOS server.

No access to, or mutation of, workspace data. Legacy HTTP Basic remains supported.
"""
import base64
import hashlib
import hmac
import html
import os
import secrets
import threading
import time
from http.cookies import SimpleCookie
from urllib.parse import parse_qs, urlparse

COOKIE_NAME = "lifeos_browser_v153"
MAX_AGE = 12 * 60 * 60
_attempts = {}
_lock = threading.Lock()


def _synthetic_preview():
    # The demo launcher sets this explicitly; request headers cannot select it.
    return os.environ.get('LIFEOS_SYNTHETIC_PREVIEW') == '1'


def credentials_equal(supplied, expected):
    """Compare exact UTF-8 bytes without failing on non-ASCII input."""
    try:
        return hmac.compare_digest(supplied.encode("utf-8"), expected.encode("utf-8"))
    except (AttributeError, TypeError, UnicodeEncodeError):
        return False


def credential_attempt(remote, supplied_user, supplied_password, expected_user, expected_password):
    """Atomically apply the same failed-attempt limit to both sign-in paths."""
    now = time.monotonic()
    with _lock:
        recent = [t for t in _attempts.get(remote, []) if now - t < 300]
        if len(recent) >= 12:
            _attempts[remote] = recent
            return "limited"
        user_matches = credentials_equal(supplied_user, expected_user)
        password_matches = credentials_equal(supplied_password, expected_password)
        if user_matches and password_matches:
            # Keep recent failures until they expire. Otherwise a valid Basic
            # request from a shared proxy could repeatedly reset the limit.
            if recent:
                _attempts[remote] = recent
            else:
                _attempts.pop(remote, None)
            return "valid"
        _attempts[remote] = recent + [now]
        return "invalid"


def _key(password, token):
    return hashlib.sha256(("LifeOS browser session v153\x00" + password + "\x00" + token).encode()).digest()


def _sign(payload, password, token):
    return hmac.new(_key(password, token), payload.encode("ascii"), hashlib.sha256).hexdigest()


def is_signed_in(headers, password, token):
    try:
        cookie = SimpleCookie()
        cookie.load(headers.get("Cookie", ""))
        value = cookie[COOKIE_NAME].value
        payload, signature = value.rsplit(".", 1)
        version, issued, nonce = payload.split(":", 2)
        age = time.time() - int(issued)
        return (version == "1" and 0 <= age <= MAX_AGE and
                len(nonce) >= 12 and hmac.compare_digest(_sign(payload, password, token), signature))
    except (KeyError, ValueError, TypeError):
        return False



def session_identity(headers, password, token):
    """Return a non-secret identifier for a currently valid signed session."""
    if not is_signed_in(headers, password, token):
        return None
    try:
        jar = SimpleCookie()
        jar.load(headers.get("Cookie", ""))
        value = jar[COOKIE_NAME].value
        payload = value.rsplit(".", 1)[0]
        issued = int(payload.split(":", 2)[1])
        return hashlib.sha256(value.encode("ascii")).hexdigest(), issued + MAX_AGE
    except (KeyError, ValueError, TypeError, UnicodeEncodeError):
        return None


def is_logged_out(headers, password, token):
    """Signed logout marker prevents cached HTTP Basic credentials from silently reauthenticating."""
    try:
        jar = SimpleCookie()
        jar.load(headers.get("Cookie", ""))
        value = jar[COOKIE_NAME].value
        payload, signature = value.rsplit(".", 1)
        version, issued, nonce = payload.split(":", 2)
        age = time.time() - int(issued)
        return (version == "0" and 0 <= age <= MAX_AGE and
                len(nonce) >= 12 and
                hmac.compare_digest(_sign(payload, password, token), signature))
    except (KeyError, ValueError, TypeError):
        return False


def _cookie(handler, value):
    secure = handler.headers.get("X-Forwarded-Proto", "").split(",")[0].strip() == "https"
    result = COOKIE_NAME + "=" + value + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + str(MAX_AGE)
    if secure:
        result += "; Secure"
    return result


def _csrf_token(secret, purpose):
    payload = str(int(time.time())) + ":" + secrets.token_urlsafe(18)
    mac = hmac.new(hashlib.sha256(("lifeos-csrf-v157:" + secret).encode()).digest(),
                   (purpose + ":" + payload).encode(), hashlib.sha256).hexdigest()
    return payload + "." + mac


def _csrf_valid(secret, purpose, submitted):
    try:
        payload, mac = submitted.rsplit(".", 1)
        timestamp, nonce = payload.split(":", 1)
        if len(nonce) < 12 or not (0 <= time.time() - int(timestamp) < 1800):
            return False
        expected = hmac.new(hashlib.sha256(("lifeos-csrf-v157:" + secret).encode()).digest(),
                            (purpose + ":" + payload).encode(), hashlib.sha256).hexdigest()
        return hmac.compare_digest(mac, expected)
    except (AttributeError, ValueError, TypeError):
        return False


def show_logout(handler, token):
    body = """<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sign out · LifeOS Personal</title><style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:22px;background:#020b1d;color:#f2f8fc;font:16px system-ui,sans-serif}
main{width:min(100%,420px);padding:28px;background:#07172b;border:1px solid #315166;border-radius:24px}
h1{font-size:28px}p{line-height:1.5;color:#b2c6d4}button,a{font:inherit;display:block;text-align:center;padding:15px;border-radius:13px;margin-top:14px;width:100%;text-decoration:none}
button{border:0;background:#087c65;color:white;font-weight:700}a{border:1px solid #3a566b;color:white}
</style></head><body><main><h1>Sign out of LifeOS?</h1>
<p>This ends this browser's synthetic test session. Test records may reset when the service sleeps or restarts.</p>
<p>Do not use this service for personal records or as a backup.</p>
<form action="/logout" method="post"><button type="submit">Log out</button></form><a href="/">Stay signed in</a>
</main></body></html>"""
    if not _synthetic_preview():
        body = body.replace("<p>This ends this browser's synthetic test session. Test records may reset when the service sleeps or restarts.</p>\n<p>Do not use this service for personal records or as a backup.</p>",
                            "<p>This ends the current browser session.</p>")
    body = body.replace('<form action="/logout" method="post">', '<form action="/logout" method="post"><input type="hidden" name="csrf" value="' + _csrf_token(token, "logout") + '">')
    _response(handler, 200, body)


def logout(handler, password, token, revoke_session=None):
    # A same-origin form POST is required to prevent cross-site forced sign-out.
    fields = _read_fields(handler)
    if fields is None or not (_same_origin(handler) or _csrf_valid(token, "logout", fields.get("csrf", [""])[0])):
        _response(handler, 403, "Forbidden")
        return
    identity = session_identity(handler.headers, password, token)
    if identity and revoke_session is not None:
        try:
            revoke_session(*identity)
        except Exception:
            _response(handler, 503, "Sign out could not be completed securely. Please retry.")
            return
    payload = "0:" + str(int(time.time())) + ":" + secrets.token_urlsafe(18)
    marker = payload + "." + _sign(payload, password, token)
    _response(handler, 303, "", cookie=_cookie(handler, marker), redirect="/login?logged_out=1")


def _response(handler, status, body, cookie=None, redirect=None):
    blob = body.encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "text/html; charset=utf-8")
    handler.send_header("Content-Length", str(len(blob)))
    handler.send_header("Cache-Control", "no-store")
    handler.send_header("X-Content-Type-Options", "nosniff")
    handler.send_header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'")
    handler.send_header("Referrer-Policy", "no-referrer")
    handler.send_header("X-Frame-Options", "DENY")
    if cookie:
        handler.send_header("Set-Cookie", cookie)
    if redirect:
        handler.send_header("Location", redirect)
    handler.end_headers()
    handler.wfile.write(blob)


def _page(error=False, token=''):
    message = '<p role="alert" class="error">Credentials not accepted. Please try again.</p>' if error else ""
    page = """<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sign in · LifeOS Personal</title>
<style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#020b1d;color:#f2f8fc;font:16px system-ui,-apple-system,sans-serif;padding:22px}
main{width:min(100%,420px);padding:28px;border:1px solid #315166;border-radius:24px;background:#07172b;box-shadow:0 16px 50px #0006}
.logo{font-weight:800;color:#53c5aa;letter-spacing:.04em}h1{font-size:28px;margin:20px 0 8px}p{color:#a9c1ce;line-height:1.55}
label{display:block;margin-top:20px;font-weight:600}input{width:100%;margin-top:8px;padding:14px;border-radius:12px;border:1px solid #446177;background:#10243b;color:white;font:inherit;min-height:50px}
input:focus-visible,button:focus-visible{outline:3px solid #6ddcc0;outline-offset:3px}
button{margin-top:24px;width:100%;border:0;border-radius:13px;background:#087c65;color:#fff;font:inherit;font-weight:800;padding:16px;min-height:54px}
.error{color:#ffb4ae}small{display:block;color:#99b0c2;margin-top:20px;line-height:1.5}
</style></head><body><main><div class="logo">LIFEOS · PERSONAL</div>
<h1>Synthetic test Preview</h1><p>Use the separate demo credentials provided for this test service. Do not enter your personal LifeOS credentials or personal records.</p>
""" + message + """
<form method="post" action="/login" autocomplete="on">
<label for="username">Username</label><input id="username" name="username" autocomplete="username" required maxlength="200">
<label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required>
<button type="submit">Sign in securely</button></form>
<small>This isolated demo contains synthetic data only and may reset when the service sleeps or restarts. Do not use it as a backup.</small>
</main></body></html>"""
    if not _synthetic_preview():
        page = page.replace("<h1>Synthetic test Preview</h1><p>Use the separate demo credentials provided for this test service. Do not enter your personal LifeOS credentials or personal records.</p>",
                            "<h1>Sign in to LifeOS</h1><p>Use your LifeOS credentials to continue.</p>")
        page = page.replace("<small>This isolated demo contains synthetic data only and may reset when the service sleeps or restarts. Do not use it as a backup.</small>", "")
    return page.replace('<form method="post" action="/login" autocomplete="on">',
                        '<form method="post" action="/login" autocomplete="on"><input type="hidden" name="csrf" value="' + _csrf_token(token, "login") + '">')


def show_login(handler, token):
    signed_out = "logged_out=1" in handler.path
    page = _page(token=token)
    if signed_out:
        if _synthetic_preview():
            page = page.replace("<h1>Synthetic test Preview</h1>", "<h1>You are signed out</h1><p>Synthetic test records may reset when this service restarts.</p>")
        else:
            page = page.replace("<h1>Sign in to LifeOS</h1>", "<h1>You are signed out</h1>")
    _response(handler, 200, page)


def _same_origin(handler):
    # Reject cross-site requests. Modern browsers send Origin on form POST.
    origin = handler.headers.get("Origin", "")
    host = handler.headers.get("Host", "")
    if not host:
        return False
    # Explicit Origin takes priority; reject cross-origin posts.
    if origin:
        parsed = urlparse(origin)
        return parsed.scheme in ("https", "http") and parsed.netloc == host
    # Mobile browsers sometimes omit Origin for same-origin form submissions.
    # Require independently supplied same-origin Referer or Fetch Metadata.
    referer = handler.headers.get("Referer", "")
    if referer:
        parsed = urlparse(referer)
        return parsed.scheme in ("https", "http") and parsed.netloc == host
    return handler.headers.get("Sec-Fetch-Site", "") == "same-origin"


def _read_fields(handler):
    try:
        length = int(handler.headers.get("Content-Length", "0"))
        if length < 0 or length > 4096:
            return None
        return parse_qs(handler.rfile.read(length).decode("utf-8"), keep_blank_values=True)
    except (ValueError, UnicodeError):
        return None


def login(handler, username, password, token, ensure_session_store=None):
    fields = _read_fields(handler)
    if fields is None:
        _response(handler, 413, "Invalid form")
        return
    if not (_same_origin(handler) or _csrf_valid(token, "login", fields.get("csrf", [""])[0])):
        _response(handler, 403, "Forbidden")
        return
    typed_user = fields.get("username", [""])[0]
    typed_password = fields.get("password", [""])[0]
    outcome = credential_attempt(handler.client_address[0], typed_user, typed_password, username, password)
    if outcome == "limited":
        _response(handler, 429, "Too many sign-in attempts. Try again later.")
        return
    if outcome != "valid":
        _response(handler, 401, _page(error=True, token=token))
        return
    if ensure_session_store is not None:
        try:
            ensure_session_store()
        except Exception:
            _response(handler, 503, "Sign in is temporarily unavailable. Please retry.")
            return
    payload = "1:" + str(int(time.time())) + ":" + secrets.token_urlsafe(18)
    value = payload + "." + _sign(payload, password, token)
    secure = handler.headers.get("X-Forwarded-Proto", "").split(",")[0].strip() == "https"
    cookie = COOKIE_NAME + "=" + value + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + str(MAX_AGE)
    if secure:
        cookie += "; Secure"
    _response(handler, 303, "", cookie=cookie, redirect="/")


def unauthenticated(handler, path, method):
    if method == "GET" and path in ("/", "/index.html", "/calendar.html"):
        _response(handler, 303, "", redirect="/login")
        return
    handler.send_response(401)
    handler.send_header("Content-Length", "0")
    handler.send_header("Cache-Control", "no-store")
    handler.send_header("X-Content-Type-Options", "nosniff")
    handler.end_headers()
