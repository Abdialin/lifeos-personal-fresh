"""Synthetic launcher must not expose unreviewed beta account endpoints."""
import base64
import contextlib
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import time
import unittest
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent


def unused_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


def request(port, path, method='GET', authenticated=False):
    headers = {}
    if authenticated:
        token = base64.b64encode(b'synthetic-user:synthetic-password').decode('ascii')
        headers = {'Authorization': 'Basic ' + token, 'X-LifeOS-Token': 'synthetic-token'}
    data = b'ignored' if method == 'POST' else None
    try:
        with urlopen(Request('http://127.0.0.1:' + str(port) + path, data=data,
                             headers=headers, method=method), timeout=3) as response:
            return response.status, response.read()
    except HTTPError as exc:
        return exc.code, exc.read()


@contextlib.contextmanager
def disposable_server(disable_beta):
    with tempfile.TemporaryDirectory(prefix='lifeos-account-surface-') as directory:
        port = unused_port()
        env = {'PATH': os.defpath, 'LANG': 'C.UTF-8', 'PYTHONDONTWRITEBYTECODE': '1',
               'PORT': str(port), 'LIFEOS_DB': str(Path(directory) / 'synthetic.sqlite3'),
               'LIFEOS_USERNAME': 'synthetic-user', 'LIFEOS_PASSWORD': 'synthetic-password',
               'LIFEOS_TOKEN': 'synthetic-token', 'LIFEOS_ACCOUNT_API_ENABLED': '0'}
        if disable_beta:
            env['LIFEOS_BETA_ACCOUNT_ENABLED'] = '0'
        process = subprocess.Popen([sys.executable, '-u', str(ROOT / 'server.py')], cwd=ROOT, env=env,
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            for _ in range(100):
                if process.poll() is not None:
                    raise RuntimeError('disposable server exited before readiness')
                try:
                    if request(port, '/healthz')[0] == 200:
                        break
                except (OSError, URLError):
                    time.sleep(0.1)
            else:
                raise RuntimeError('disposable server did not become ready')
            yield port
        finally:
            process.terminate()
            try:
                process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait(timeout=10)


class SyntheticAccountSurfaceTests(unittest.TestCase):
    def test_explicit_disabled_switch_hides_all_beta_routes(self):
        with disposable_server(True) as port:
            for path in ('/account/register', '/account/login', '/account/home', '/account/app', '/account/workspace'):
                with self.subTest(path=path):
                    self.assertEqual(request(port, path)[0], 404)
            for path in ('/account/register', '/account/login', '/account/logout', '/account/workspace/add',
                         '/account/workspace/finish', '/account/app/action'):
                with self.subTest(path=path):
                    self.assertEqual(request(port, path, 'POST')[0], 404)
            status, body = request(port, '/api/state', authenticated=True)
            self.assertEqual(status, 200)
            self.assertEqual(json.loads(body), {'revision': 0, 'data': None})

    def test_legacy_default_keeps_existing_registration_page(self):
        with disposable_server(False) as port:
            self.assertEqual(request(port, '/account/register')[0], 200)
            self.assertEqual(request(port, '/account/login')[0], 200)
            self.assertEqual(request(port, '/account/home')[0], 503)


if __name__ == '__main__': unittest.main()
