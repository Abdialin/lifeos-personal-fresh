"""Real HTTP tests against a dedicated disposable local PostgreSQL account DB."""
import hashlib
from http.cookies import SimpleCookie
import json
import os
from pathlib import Path
import secrets
import socket
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

ROOT = Path(__file__).resolve().parent
ORIGIN = 'https://synthetic.invalid'


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs): return None


def unused_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


def request(port, path, *, method='GET', body=None, headers=None):
    req = Request('http://127.0.0.1:' + str(port) + path, data=body, headers=headers or {}, method=method)
    opener = build_opener(ProxyHandler({}), NoRedirect())
    try:
        with opener.open(req, timeout=8) as response:
            return response.status, response.read(), response.headers
    except HTTPError as exc:
        return exc.code, exc.read(), exc.headers


@unittest.skipUnless(os.environ.get('LIFEOS_TEST_DISPOSABLE_POSTGRES') == '1',
                     'Explicit disposable PostgreSQL opt-in required')
class AccountHttpPostgresIntegration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import psycopg
        from psycopg import sql
        from personal_account_postgres_v1 import AccountStore
        admin = os.environ.get('LIFEOS_DATABASE_URL', '')
        parsed = urlsplit(admin)
        if (parsed.scheme != 'postgresql' or parsed.hostname not in ('localhost', '127.0.0.1')
                or parsed.port != 5432 or parsed.path != '/lifeos_test'
                or parsed.username != 'lifeos_test' or not parsed.password or parsed.query or parsed.fragment):
            raise RuntimeError('Only the disposable local PostgreSQL test service is allowed')
        cls.name = 'lifeos_account_test_' + secrets.token_hex(6)
        with psycopg.connect(admin, autocommit=True) as db:
            if db.execute('SELECT current_database(),current_user').fetchone() != ('lifeos_test', 'lifeos_test'):
                raise RuntimeError('Disposable PostgreSQL identity mismatch')
            db.execute(sql.SQL('CREATE DATABASE {}').format(sql.Identifier(cls.name)))
        cls.url = urlunsplit((parsed.scheme, parsed.netloc, '/' + cls.name, '', ''))
        cls.host, cls.user = parsed.hostname, parsed.username
        cls.store = AccountStore(lambda: psycopg.connect(cls.url, connect_timeout=5))
        cls.store.initialize()
        cls.folder = tempfile.TemporaryDirectory(prefix='lifeos-account-http-')
        cls.legacy_path = Path(cls.folder.name) / 'legacy.sqlite3'
        with sqlite3.connect(cls.legacy_path) as db:
            db.execute('CREATE TABLE sentinel (value text)')
            db.execute('INSERT INTO sentinel(value) VALUES (?)', ('synthetic legacy sentinel',))
        cls.legacy_hash = hashlib.sha256(cls.legacy_path.read_bytes()).digest()
        cls.demo_user = 'synthetic-user-' + secrets.token_hex(4)
        cls.demo_password = secrets.token_urlsafe(32)
        cls.demo_token = secrets.token_urlsafe(32)
        cls.rate_secret = secrets.token_urlsafe(32)

    @classmethod
    def tearDownClass(cls):
        cls.folder.cleanup()

    def start_server(self):
        port = unused_port()
        env = {'PATH': os.defpath, 'LANG': 'C.UTF-8', 'PYTHONDONTWRITEBYTECODE': '1',
               'PORT': str(port), 'LIFEOS_DB': str(self.legacy_path),
               'LIFEOS_USERNAME': self.demo_user, 'LIFEOS_PASSWORD': self.demo_password,
               'LIFEOS_TOKEN': self.demo_token, 'LIFEOS_BETA_ACCOUNT_ENABLED': '0',
               'LIFEOS_ACCOUNT_API_ENABLED': '1', 'LIFEOS_ACCOUNT_BACKEND': 'postgres', 'LIFEOS_ACCOUNT_SYNTHETIC_ONLY': '1',
               'LIFEOS_ACCOUNT_API_ORIGIN': ORIGIN, 'LIFEOS_ACCOUNT_DATABASE_URL': self.url,
               'LIFEOS_ACCOUNT_EXPECTED_HOST': self.host, 'LIFEOS_ACCOUNT_EXPECTED_DATABASE': self.name,
               'LIFEOS_ACCOUNT_EXPECTED_USER': self.user, 'LIFEOS_ACCOUNT_RATE_SECRET': self.rate_secret,
               'LIFEOS_TEST_DISPOSABLE_POSTGRES': '1'}
        process = subprocess.Popen([sys.executable, '-u', str(ROOT / 'server.py')], cwd=ROOT, env=env,
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(150):
            if process.poll() is not None:
                raise RuntimeError('Isolated account server exited before readiness')
            try:
                if request(port, '/healthz')[0] == 200:
                    return process, port
            except (OSError, URLError):
                time.sleep(0.1)
        process.terminate(); process.wait(timeout=10)
        raise RuntimeError('Isolated account server did not become ready')

    @staticmethod
    def stop_server(process):
        if process and process.poll() is None:
            process.terminate()
            try: process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                process.kill(); process.wait(timeout=10)

    def private_cookie(self, port):
        form = urlencode({'username': self.demo_user, 'password': self.demo_password}).encode()
        status, _, headers = request(port, '/login', method='POST', body=form,
            headers={'Origin': 'http://127.0.0.1:' + str(port), 'Content-Type': 'application/x-www-form-urlencoded'})
        self.assertEqual(status, 303)
        cookie = SimpleCookie(); cookie.load(headers.get('Set-Cookie', ''))
        self.assertIn('lifeos_browser_v153', cookie)
        return 'lifeos_browser_v153=' + cookie['lifeos_browser_v153'].value

    def api(self, port, cookie, method, path, body=None, token=None, origin=ORIGIN):
        headers = {'Cookie': cookie, 'Origin': origin, 'Content-Type': 'application/json'}
        if token is not None:
            headers['Authorization'] = 'Bearer ' + token
        raw = json.dumps(body).encode() if body is not None else None
        status, data, response_headers = request(port, '/api/account/v117' + path,
                                                   method=method, body=raw, headers=headers)
        self.assertIn('no-store', response_headers.get('Cache-Control', ''))
        return status, json.loads(data)

    def test_account_http_isolation_recovery_restart_and_legacy_preservation(self):
        process = None
        try:
            process, port = self.start_server()
            cookie = self.private_cookie(port)
            status, body, _ = request(port, '/api/account/v117/status', headers={'Cookie': cookie})
            self.assertEqual(status, 200)
            self.assertEqual(json.loads(body), {'enabled': True, 'capabilities': ['profile-security-v1']})
            status, _, headers = request(port, '/personal_account_settings_v1.js', headers={'Cookie': cookie})
            self.assertEqual(status, 200)
            self.assertIn('javascript', headers.get('Content-Type', ''))
            self.assertEqual(request(port, '/', headers={'Cookie': cookie})[0], 503)
            self.assertEqual(request(port, '/', method='HEAD', headers={'Cookie': cookie})[0], 503)
            for path in ('/api/state', '/api/preferences/v89', '/api/calendar/audit', '/backup'):
                self.assertEqual(request(port, path, headers={'Cookie': cookie, 'X-LifeOS-Token': self.demo_token})[0], 403)
            self.assertEqual(request(port, '/account/register')[0], 404)
            suffix = secrets.token_hex(4)
            alice, bob = 'alice_' + suffix, 'bob_' + suffix
            alice_password, bob_password = secrets.token_urlsafe(24), secrets.token_urlsafe(24)
            for username, password in ((alice, alice_password), (bob, bob_password)):
                status, _ = self.api(port, cookie, 'POST', '/register',
                    {'username': username, 'password': password, 'displayName': 'Synthetic user'})
                self.assertEqual(status, 201)
            status, a = self.api(port, cookie, 'POST', '/login', {'username': alice, 'password': alice_password})
            self.assertEqual(status, 200); alice_token = a['token']
            status, b = self.api(port, cookie, 'POST', '/login', {'username': bob, 'password': bob_password})
            self.assertEqual(status, 200); bob_token = b['token']
            alice_id = self.api(port, cookie, 'GET', '/profile', token=alice_token)[1]['accountId']
            bob_id = self.api(port, cookie, 'GET', '/profile', token=bob_token)[1]['accountId']
            self.assertRegex(alice_id, r'^[a-f0-9]{32}$'); self.assertNotEqual(alice_id, bob_id)
            self.assertEqual(self.api(port, cookie, 'POST', '/workspace/read', {'accountId': bob_id}, alice_token)[0], 403)
            self.assertEqual(self.api(port, cookie, 'POST', '/workspace/read', {'accountId': None}, alice_token)[0], 403)
            self.assertEqual(self.api(port, cookie, 'POST', '/workspace/read', {'accountId': alice_id}, alice_token)[1]['revision'], 0)
            mismatched = {'accountId': bob_id, 'revision': 0, 'data': {'version': 1}, 'operationId': 'synthetic-owner-reject-01'}
            self.assertEqual(self.api(port, cookie, 'PUT', '/workspace/bound', mismatched, alice_token)[0], 403)
            self.assertEqual(self.api(port, cookie, 'GET', '/workspace', token=bob_token)[1]['revision'], 0)
            status, _ = self.api(port, cookie, 'GET', '/workspace', token=alice_token,
                                  origin='https://attacker.invalid')
            self.assertEqual(status, 403)
            initial = {'version': 1, 'sessions': [{'id': 'synthetic-alice'}], 'events': []}
            operation = 'synthetic-operation-' + secrets.token_hex(8)
            payload = {'revision': 0, 'data': initial, 'operationId': operation}
            self.assertEqual(self.api(port, cookie, 'PUT', '/workspace/bound', dict(payload, accountId=alice_id), alice_token)[0], 200)
            status, replay = self.api(port, cookie, 'PUT', '/workspace', payload, alice_token)
            self.assertEqual(status, 200); self.assertTrue(replay['replayed'])
            changed = {'revision': 0, 'data': {'version': 1, 'sessions': []}, 'operationId': operation}
            self.assertEqual(self.api(port, cookie, 'PUT', '/workspace', changed, alice_token)[0], 409)
            self.assertIsNone(self.api(port, cookie, 'GET', '/workspace', token=bob_token)[1]['data'])
            self.assertEqual(self.api(port, cookie, 'GET', '/workspace?owner=' + bob, token=alice_token)[0], 400)
            barrier, statuses, errors = threading.Barrier(2), [], []
            def write(number):
                try:
                    update = {'revision': 1, 'data': {'version': 1, 'sessions': [{'id': 'writer-' + str(number)}]},
                              'operationId': 'synthetic-race-' + str(number) + '-' + secrets.token_hex(6)}
                    barrier.wait(timeout=10)
                    statuses.append(self.api(port, cookie, 'PUT', '/workspace', update, alice_token)[0])
                except Exception as exc:
                    errors.append(type(exc).__name__)
            threads = [threading.Thread(target=write, args=(number,)) for number in (1, 2)]
            for thread in threads: thread.start()
            for thread in threads: thread.join(30)
            self.assertFalse(any(thread.is_alive() for thread in threads))
            self.assertEqual(errors, []); self.assertEqual(sorted(statuses), [200, 409])
            self.assertEqual(self.api(port, cookie, 'GET', '/workspace', token=alice_token)[1]['revision'], 2)
            new_password = secrets.token_urlsafe(24)
            self.assertEqual(self.api(port, cookie, 'POST', '/password',
                {'currentPassword': alice_password, 'newPassword': new_password}, alice_token)[0], 200)
            self.assertEqual(self.api(port, cookie, 'GET', '/workspace', token=alice_token)[0], 403)
            self.assertEqual(self.api(port, cookie, 'POST', '/login', {'username': alice, 'password': alice_password})[0], 403)
            status, result = self.api(port, cookie, 'POST', '/login', {'username': alice, 'password': new_password})
            self.assertEqual(status, 200); alice_token = result['token']
            self.assertEqual(self.api(port, cookie, 'GET', '/profile', token=alice_token)[1]['accountId'], alice_id)
            self.assertEqual(self.api(port, cookie, 'POST', '/recovery/codes', {'currentPassword': new_password}, alice_token)[0], 404)
            status, result = self.api(port, cookie, 'GET', '/recovery/codes/status', token=alice_token)
            self.assertEqual(status, 200)
            codes = ['lifeos-' + secrets.token_urlsafe(24) for _ in range(8)]
            prepared = {'currentPassword': new_password, 'expectedRevision': result['revision'], 'codes': codes}
            status, result = self.api(port, cookie, 'POST', '/recovery/codes/prepared', prepared, alice_token)
            self.assertEqual(status, 200); self.assertFalse(result['replayed'])
            status, repeated = self.api(port, cookie, 'POST', '/recovery/codes/prepared', prepared, alice_token)
            self.assertEqual(status, 200); self.assertTrue(repeated['replayed']); self.assertEqual(repeated['revision'], result['revision'])
            stale = dict(prepared, codes=['lifeos-' + secrets.token_urlsafe(24) for _ in range(8)])
            self.assertEqual(self.api(port, cookie, 'POST', '/recovery/codes/prepared', stale, alice_token)[0], 409)
            recovery_code = codes[0]
            recovered_password = secrets.token_urlsafe(24)
            self.assertEqual(self.api(port, cookie, 'POST', '/recover',
                {'username': bob, 'code': recovery_code, 'newPassword': recovered_password})[0], 403)
            self.assertEqual(self.api(port, cookie, 'POST', '/recover',
                {'username': alice, 'code': recovery_code, 'newPassword': recovered_password})[0], 200)
            self.assertEqual(self.api(port, cookie, 'POST', '/recover',
                {'username': alice, 'code': recovery_code, 'newPassword': recovered_password})[0], 403)
            self.assertEqual(self.api(port, cookie, 'GET', '/profile', token=alice_token)[0], 403)
            status, result = self.api(port, cookie, 'POST', '/login', {'username': alice, 'password': recovered_password})
            self.assertEqual(status, 200); alice_token = result['token']
            self.assertEqual(self.api(port, cookie, 'GET', '/profile', token=alice_token)[1]['accountId'], alice_id)
            self.stop_server(process); process = None
            process, port = self.start_server()
            cookie = self.private_cookie(port)
            self.assertEqual(self.api(port, cookie, 'GET', '/workspace', token=alice_token)[1]['revision'], 2)
            self.assertIsNone(self.api(port, cookie, 'GET', '/workspace', token=bob_token)[1]['data'])
            self.assertEqual(hashlib.sha256(self.legacy_path.read_bytes()).digest(), self.legacy_hash)
        finally:
            self.stop_server(process)

    def test_five_year_synthetic_history_through_real_http(self):
        from test_account_postgres_v1 import synthetic_long_history
        process = None
        try:
            process, port = self.start_server()
            cookie = self.private_cookie(port)
            user = 'long_' + secrets.token_hex(4)
            password = secrets.token_urlsafe(24)
            self.assertEqual(self.api(port, cookie, 'POST', '/register',
                {'username': user, 'password': password, 'displayName': 'Synthetic long history'})[0], 201)
            status, result = self.api(port, cookie, 'POST', '/login', {'username': user, 'password': password})
            self.assertEqual(status, 200); token = result['token']
            fixture = synthetic_long_history()
            payload = {'revision': 0, 'data': fixture, 'operationId': 'synthetic-long-http-' + secrets.token_hex(8)}
            status, saved = self.api(port, cookie, 'PUT', '/workspace', payload, token)
            self.assertEqual(status, 200); self.assertEqual(saved['revision'], 1)
            status, loaded = self.api(port, cookie, 'GET', '/workspace', token=token)
            self.assertEqual(status, 200); self.assertEqual(loaded['revision'], 1)
            self.assertEqual(len(loaded['data']['sessions']), 14_600)
            digest = lambda value: hashlib.sha256(json.dumps(value, sort_keys=True, separators=(',', ':')).encode()).digest()
            self.assertEqual(digest(loaded['data']), digest(fixture))
            self.assertEqual(hashlib.sha256(self.legacy_path.read_bytes()).digest(), self.legacy_hash)
        finally:
            self.stop_server(process)

    def test_incomplete_uploads_are_bounded_and_slots_recover(self):
        process, sockets = None, []
        try:
            process, port = self.start_server()
            cookie = self.private_cookie(port)
            for _ in range(2):
                conn = socket.create_connection(('127.0.0.1', port), timeout=5)
                headers = ('POST /api/account/v117/login HTTP/1.1\r\nHost: 127.0.0.1\r\n'
                           'Origin: ' + ORIGIN + '\r\nCookie: ' + cookie + '\r\n'
                           'Content-Type: application/json\r\nContent-Length: 100\r\n\r\n{')
                conn.sendall(headers.encode('ascii')); sockets.append(conn)
            deadline = time.monotonic() + 5
            while True:
                status, _ = self.api(port, cookie, 'GET', '/profile')
                if status == 503 or time.monotonic() >= deadline: break
                time.sleep(0.05)
            self.assertEqual(status, 503, 'Two incomplete requests must bound additional account work')
            for conn in sockets: conn.close()
            sockets.clear()
            deadline = time.monotonic() + 5
            while True:
                status, _ = self.api(port, cookie, 'GET', '/profile')
                if status == 403 or time.monotonic() >= deadline: break
                time.sleep(0.05)
            self.assertEqual(status, 403, 'Slots return after interrupted connections')
            self.assertEqual(hashlib.sha256(self.legacy_path.read_bytes()).digest(), self.legacy_hash)
        finally:
            for conn in sockets: conn.close()
            self.stop_server(process)


if __name__ == '__main__': unittest.main()
