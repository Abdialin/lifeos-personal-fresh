"""One-time HTTP account rehearsal in a freshly created synthetic Neon database.

Only the previously authorized project, role, hosts and dedicated database are
allowed. The account UI remains intentionally disabled. Never log credentials.
"""
import hashlib
import os
from pathlib import Path
import secrets
import sqlite3
import subprocess
import sys
import tempfile
import time
from urllib.error import URLError

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / 'scripts'))
import verify_synthetic_neon_app as guard
from test_account_http_pg_integration import AccountHttpPostgresIntegration, ORIGIN, request, unused_port


class NeonHttpRehearsal(AccountHttpPostgresIntegration):
    def start_server(self):
        port = unused_port()
        env = {'PATH': os.defpath, 'LANG': 'C.UTF-8', 'PYTHONUNBUFFERED': '1',
               'PYTHONDONTWRITEBYTECODE': '1', 'PORT': str(port), 'LIFEOS_DB': str(self.legacy_path),
               'LIFEOS_USERNAME': self.demo_user, 'LIFEOS_PASSWORD': self.demo_password,
               'LIFEOS_TOKEN': self.demo_token, 'LIFEOS_BETA_ACCOUNT_ENABLED': '0',
               'LIFEOS_ACCOUNT_API_ENABLED': '1', 'LIFEOS_ACCOUNT_BACKEND': 'postgres',
               'LIFEOS_ACCOUNT_SYNTHETIC_ONLY': '1', 'LIFEOS_ACCOUNT_API_ORIGIN': ORIGIN,
               'LIFEOS_ACCOUNT_DATABASE_URL': self.pool_uri,
               'LIFEOS_ACCOUNT_EXPECTED_HOST': guard.POOLED,
               'LIFEOS_ACCOUNT_EXPECTED_DATABASE': getattr(self, 'database', guard.ACCOUNT_DB),
               'LIFEOS_ACCOUNT_EXPECTED_USER': guard.ROLE,
               'LIFEOS_ACCOUNT_EXPECTED_PROJECT': guard.PROJECT,
               'LIFEOS_ACCOUNT_SYNTHETIC_MARKER': self.marker,
               'LIFEOS_ACCOUNT_RATE_SECRET': self.rate_secret}
        process = subprocess.Popen([sys.executable, '-u', str(ROOT / 'server.py')], cwd=ROOT, env=env,
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(150):
            if process.poll() is not None:
                raise guard.Refuse('synthetic account server exited before readiness')
            try:
                if request(port, '/healthz')[0] == 200:
                    return process, port
            except (OSError, URLError):
                time.sleep(0.2)
        self.stop_server(process)
        raise guard.Refuse('synthetic account server did not become ready')


def main():
    stage = 'configuration'
    try:
        api_key = guard.approved_env(os.environ)
        stage = 'connection setup'
        direct_uri = guard.fetch_uri(api_key, guard.ACCOUNT_DB, pooled=False)
        pool_uri = guard.fetch_uri(api_key, guard.ACCOUNT_DB, pooled=True)
        del api_key
        os.environ.pop('NEON_API_KEY', None)
        import psycopg
        from personal_account_postgres_v1 import AccountStore
        marker = secrets.token_urlsafe(36)
        stage = 'empty target verification'
        with guard.verified_connection(psycopg, direct_uri, guard.ACCOUNT_DB) as conn:
            guard.assert_empty(conn)
            guard.seed_guard(conn, marker)
        stage = 'account schema initialization'
        def connect_account_schema():
            conn = guard.verified_connection(psycopg, direct_uri, guard.ACCOUNT_DB)
            conn.rollback()  # End the identity SELECT before read-only schema verification.
            return conn
        store = AccountStore(connect_account_schema)
        store.initialize()
        store.verify_schema()
        stage = 'real HTTP account checks'
        with tempfile.TemporaryDirectory(prefix='lifeos-account-neon-') as folder:
            case = NeonHttpRehearsal('test_account_http_isolation_recovery_restart_and_legacy_preservation')
            case.pool_uri, case.marker = pool_uri, marker
            case.legacy_path = Path(folder) / 'legacy.sqlite3'
            with sqlite3.connect(case.legacy_path) as db:
                db.execute('CREATE TABLE sentinel (value text)')
                db.execute('INSERT INTO sentinel(value) VALUES (?)', ('synthetic legacy sentinel',))
            case.legacy_hash = hashlib.sha256(case.legacy_path.read_bytes()).digest()
            case.demo_user = 'synthetic-user-' + secrets.token_hex(4)
            case.demo_password, case.demo_token = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
            case.rate_secret = secrets.token_urlsafe(32)
            case.test_account_http_isolation_recovery_restart_and_legacy_preservation()
        print('PASS: Neon TLS, account HTTP isolation, competing saves, recovery and restart.')
        print('NOTE: The full browser application and durable private backup remain unverified.')
        return 0
    except Exception as exc:
        print('Synthetic Neon account verification failed at: ' + stage + '; details withheld.', file=sys.stderr)
        guard.print_safe_diagnostic(exc)
        return 1


if __name__ == '__main__':
    sys.exit(main())
