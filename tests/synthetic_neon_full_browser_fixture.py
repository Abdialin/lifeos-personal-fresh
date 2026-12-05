"""One-time real-app browser rehearsal on a fresh synthetic Neon database.

Only fixed approved project / host / role / empty database identities are used.
Synthetic demo credentials arrive through stdin; only a port and restart status
are written to stdout. Never print database URLs, keys, credentials or records.
"""
import json
import os
from pathlib import Path
import secrets
import select
import signal
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import verify_synthetic_neon_app as guard


def selected_database(env):
    revision = env.get('LIFEOS_FULL_APP_REVISION_NEON', '0')
    if revision not in ('0', '1', '2'):
        raise guard.Refuse('invalid full-app database selection')
    return {'0': guard.APP_BROWSER_DB, '1': guard.APP_V1_BROWSER_DB, '2': guard.APP_FINAL_BROWSER_DB}[revision]


def main():
    if os.environ.get('LIFEOS_FULL_APP_NEON') != '1':
        raise guard.Refuse('explicit full-app browser opt-in is missing')
    if any(key.startswith('PG') for key in os.environ):
        raise guard.Refuse('inherited PostgreSQL overrides are not allowed')
    credentials = json.loads(sys.stdin.readline(4096))
    if set(credentials) != {'username', 'password', 'token'}:
        raise guard.Refuse('invalid synthetic fixture credentials')
    database = selected_database(os.environ)
    key = guard.approved_env(os.environ)
    direct = guard.fetch_uri(key, database, pooled=False)
    pooled = guard.fetch_uri(key, database, pooled=True)
    del key
    os.environ.pop('NEON_API_KEY', None)
    import psycopg
    marker = secrets.token_urlsafe(36)
    with guard.verified_connection(psycopg, direct, database) as conn:
        guard.assert_empty(conn)
        guard.seed_guard(conn, marker)
    port = guard.available_port()
    running = [True]
    signal.signal(signal.SIGTERM, lambda *_: running.__setitem__(0, False))
    process = None
    try:
        def launch():
            child = guard.launch(port, pooled, marker, credentials['username'], credentials['password'], credentials['token'], database=database)
            try:
                guard.wait_ready(child, port, credentials['username'], credentials['password'], credentials['token'])
            except BaseException:
                guard.stop(child)
                raise
            return child
        process = launch()
        print(str(port), flush=True)
        while running[0] and process.poll() is None:
            readable, _, _ = select.select([sys.stdin], [], [], 0.2)
            if not readable: continue
            command = sys.stdin.readline()
            if not command or command.strip() == 'stop': break
            if command.strip() != 'restart': raise guard.Refuse('unknown fixture command')
            guard.stop(process); process = None
            process = launch()
            print('RESTARTED', flush=True)
        if process and process.poll() is not None and running[0]:
            raise guard.Refuse('synthetic app exited unexpectedly')
    finally:
        guard.stop(process)


if __name__ == '__main__':
    try:
        main()
    except Exception:
        print('Synthetic Neon full-app browser fixture failed; details withheld.', file=sys.stderr)
        sys.exit(1)
