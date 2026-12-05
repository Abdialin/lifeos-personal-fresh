"""One-time browser account rehearsal in a fresh synthetic Neon database.

Only the pre-approved project, role, hosts and dedicated empty database are
allowed. Synthetic demo credentials arrive over stdin; only a port is printed.
No database URL, API key, account credential or record is logged.
"""
import hashlib
import json
import os
from pathlib import Path
import secrets
import signal
import sqlite3
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / 'scripts'))
import verify_synthetic_neon_app as guard
from verify_synthetic_neon_accounts import NeonHttpRehearsal


def selected_database(env):
    selected = env.get('LIFEOS_ACCOUNT_WORKSPACE_UI_NEON', '0')
    bound = env.get('LIFEOS_ACCOUNT_BOUND_UI_NEON', '0')
    recovery = env.get('LIFEOS_ACCOUNT_RECOVERY_UI_NEON', '0')
    codes = env.get('LIFEOS_ACCOUNT_CODES_UI_NEON', '0')
    if any(value not in ('0', '1') for value in (selected, bound, recovery, codes)) or (selected, bound, recovery, codes).count('1') > 1:
        raise guard.Refuse('invalid synthetic browser test selection')
    if codes == '1': return guard.ACCOUNT_CODES_BROWSER_DB
    if recovery == '1': return guard.ACCOUNT_RECOVERY_BROWSER_DB
    if bound == '1': return guard.ACCOUNT_BOUND_BROWSER_DB
    return guard.ACCOUNT_WORKSPACE_BROWSER_DB if selected == '1' else guard.ACCOUNT_BROWSER_DB


def main():
    if os.environ.get('LIFEOS_ACCOUNT_UI_NEON') != '1':
        raise guard.Refuse('explicit Neon account UI opt-in is missing')
    if any(key.startswith('PG') for key in os.environ):
        raise guard.Refuse('inherited PostgreSQL overrides are not allowed')
    credentials = json.loads(sys.stdin.readline(4096))
    if set(credentials) != {'username', 'password'}:
        raise guard.Refuse('invalid synthetic fixture configuration')
    database = selected_database(os.environ)
    key = guard.approved_env(os.environ)
    direct = guard.fetch_uri(key, database, pooled=False)
    pooled = guard.fetch_uri(key, database, pooled=True)
    del key
    os.environ.pop('NEON_API_KEY', None)
    import psycopg
    from personal_account_postgres_v1 import AccountStore
    marker = secrets.token_urlsafe(36)
    with guard.verified_connection(psycopg, direct, database) as conn:
        guard.assert_empty(conn)
        guard.seed_guard(conn, marker)
    def connect():
        conn = guard.verified_connection(psycopg, direct, database)
        conn.rollback()
        return conn
    store = AccountStore(connect)
    store.initialize(); store.verify_schema()
    running = [True]
    signal.signal(signal.SIGTERM, lambda *_: running.__setitem__(0, False))
    with tempfile.TemporaryDirectory(prefix='lifeos-neon-browser-') as folder:
        case = NeonHttpRehearsal('test_account_http_isolation_recovery_restart_and_legacy_preservation')
        case.pool_uri, case.marker, case.database = pooled, marker, database
        case.demo_user, case.demo_password = credentials['username'], credentials['password']
        case.demo_token, case.rate_secret = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
        case.legacy_path = Path(folder) / 'legacy.sqlite3'
        with sqlite3.connect(case.legacy_path) as db:
            db.execute('CREATE TABLE sentinel (value text)')
            db.execute('INSERT INTO sentinel(value) VALUES (?)', ('synthetic legacy sentinel',))
        digest = hashlib.sha256(case.legacy_path.read_bytes()).digest()
        process = None
        try:
            process, port = case.start_server()
            print(str(port), flush=True)
            while running[0] and process.poll() is None:
                time.sleep(0.1)
        finally:
            case.stop_server(process)
        if hashlib.sha256(case.legacy_path.read_bytes()).digest() != digest:
            raise guard.Refuse('synthetic legacy sentinel changed')


if __name__ == '__main__':
    try:
        main()
    except Exception:
        print('Synthetic Neon browser fixture failed; details withheld.', file=sys.stderr)
        sys.exit(1)
