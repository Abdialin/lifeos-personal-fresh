"""Disposable PostgreSQL account server for an isolated browser test.

The parent sends short-lived synthetic demo credentials over a private stdin
pipe. Only the non-secret port is returned; no credentials are logged.
"""
import json
import os
from pathlib import Path
import signal
import sys
import time

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from test_account_http_pg_integration import AccountHttpPostgresIntegration


def main():
    if os.environ.get('LIFEOS_TEST_DISPOSABLE_POSTGRES') != '1':
        raise RuntimeError('Disposable PostgreSQL opt-in required')
    credentials = json.loads(sys.stdin.readline(4096))
    if set(credentials) != {'username', 'password'}:
        raise ValueError('Invalid synthetic fixture configuration')
    case = AccountHttpPostgresIntegration('test_account_http_isolation_recovery_restart_and_legacy_preservation')
    process = None
    ready = False
    try:
        AccountHttpPostgresIntegration.setUpClass()
        ready = True
        case.demo_user = credentials['username']
        case.demo_password = credentials['password']
        process, port = case.start_server()
        print(str(port), flush=True)
        running = [True]
        signal.signal(signal.SIGTERM, lambda *_: running.__setitem__(0, False))
        while running[0] and process.poll() is None:
            time.sleep(0.1)
    finally:
        case.stop_server(process)
        if ready:
            AccountHttpPostgresIntegration.tearDownClass()


if __name__ == '__main__':
    try:
        main()
    except Exception:
        print('Disposable account browser fixture failed.', file=sys.stderr)
        sys.exit(1)
