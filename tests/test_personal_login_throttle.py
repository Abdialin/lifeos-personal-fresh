"""Synthetic-only personal login throttling and concurrent failure regression."""
import base64
import concurrent.futures
import http.client
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from urllib.parse import urlencode
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import lifeos_browser_login_v153 as login

USER, PASSWORD, TOKEN = 'synthetic-user', 'synthetic-password', 'synthetic-token'


def request(port, path, method='GET', body=None, headers=None):
    connection = http.client.HTTPConnection('127.0.0.1', port, timeout=8)
    try:
        connection.request(method, path, body=body, headers=headers or {})
        response = connection.getresponse()
        return response.status, dict(response.getheaders()), response.read()
    finally:
        connection.close()


def basic(user, password):
    return 'Basic ' + base64.b64encode((user + ':' + password).encode()).decode()


class PersonalLoginThrottle(unittest.TestCase):
    def setUp(self):
        with login._lock:
            login._attempts.clear()

    def test_concurrent_failures_are_counted_atomically_and_expire(self):
        barrier = threading.Barrier(24)
        def attempt(_):
            barrier.wait(timeout=10)
            return login.credential_attempt('synthetic-peer', USER, 'wrong', USER, PASSWORD)
        with patch.object(login.time, 'monotonic', return_value=1000):
            with concurrent.futures.ThreadPoolExecutor(max_workers=24) as pool:
                outcomes = list(pool.map(attempt, range(24)))
            self.assertEqual(outcomes.count('invalid'), 12)
            self.assertEqual(outcomes.count('limited'), 12)
            self.assertEqual(login.credential_attempt('synthetic-peer', USER, PASSWORD, USER, PASSWORD), 'limited')
            self.assertEqual(login.credential_attempt('other-peer', USER, PASSWORD, USER, PASSWORD), 'valid')
        with patch.object(login.time, 'monotonic', return_value=1301):
            self.assertEqual(login.credential_attempt('synthetic-peer', USER, PASSWORD, USER, PASSWORD), 'valid')

    def test_successful_requests_do_not_erase_recent_failures(self):
        with patch.object(login.time, 'monotonic', return_value=1000):
            for _ in range(10):
                self.assertEqual(login.credential_attempt('shared-peer', USER, 'wrong', USER, PASSWORD), 'invalid')
            self.assertEqual(login.credential_attempt('shared-peer', USER, PASSWORD, USER, PASSWORD), 'valid')
            for _ in range(2):
                self.assertEqual(login.credential_attempt('shared-peer', USER, 'wrong', USER, PASSWORD), 'invalid')
            self.assertEqual(login.credential_attempt('shared-peer', USER, PASSWORD, USER, PASSWORD), 'limited')
        with patch.object(login.time, 'monotonic', return_value=1301):
            self.assertEqual(login.credential_attempt('shared-peer', USER, PASSWORD, USER, PASSWORD), 'valid')

    def test_http_basic_and_form_share_limit_without_revoking_existing_sessions(self):
        with tempfile.TemporaryDirectory(prefix='lifeos-auth-test-') as directory:
            with socket.socket() as sock:
                sock.bind(('127.0.0.1', 0))
                port = sock.getsockname()[1]
            env = {'PATH': os.defpath, 'LANG': 'C.UTF-8', 'PYTHONUNBUFFERED': '1',
                   'PYTHONDONTWRITEBYTECODE': '1', 'PORT': str(port),
                   'LIFEOS_USERNAME': USER, 'LIFEOS_PASSWORD': PASSWORD, 'LIFEOS_TOKEN': TOKEN,
                   'LIFEOS_DB': str(Path(directory) / 'synthetic.sqlite3'),
                   'LIFEOS_ACCOUNT_API_ENABLED': '0', 'LIFEOS_BETA_ACCOUNT_ENABLED': '0'}
            process = subprocess.Popen([sys.executable, '-u', 'server.py'], cwd=ROOT, env=env,
                                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            try:
                for _ in range(100):
                    if process.poll() is not None:
                        self.fail('Disposable synthetic server exited')
                    try:
                        if request(port, '/healthz')[0] == 200:
                            break
                    except OSError:
                        time.sleep(.05)
                else:
                    self.fail('Disposable synthetic server did not start')
                origin = 'http://127.0.0.1:' + str(port)
                def form(password):
                    return request(port, '/login', 'POST', urlencode({'username': USER, 'password': password}),
                                   {'Origin': origin, 'Content-Type': 'application/x-www-form-urlencoded'})
                status, headers, _ = form(PASSWORD)
                self.assertEqual(status, 303)
                cookie = headers['Set-Cookie'].split(';', 1)[0]
                self.assertEqual(request(port, '/', headers={'Authorization': basic(USER, PASSWORD)})[0], 200)
                self.assertEqual(request(port, '/', headers={'Authorization': 'Basic invalid-base64!'})[0], 303)
                for index in range(6):
                    if index < 5:
                        self.assertEqual(request(port, '/', headers={'Authorization': basic(USER, 'wrong')})[0], 303)
                    self.assertEqual(form('wrong')[0], 401)
                self.assertEqual(request(port, '/', headers={'Authorization': basic(USER, PASSWORD)})[0], 429)
                self.assertEqual(form(PASSWORD)[0], 429)
                status, _, body = request(port, '/', 'HEAD', headers={'Authorization': basic(USER, 'wrong')})
                self.assertEqual((status, body), (429, b''))
                self.assertEqual(request(port, '/', headers={'Cookie': cookie})[0], 200,
                                 'An already authenticated session must remain usable')
                self.assertEqual(request(port, '/api/state', headers={'Cookie': cookie, 'X-LifeOS-Token': TOKEN})[0], 200)
            finally:
                process.terminate()
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait(timeout=5)


if __name__ == '__main__':
    unittest.main()
