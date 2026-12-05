"""Opt-in end-to-end Neon test using only freshly created synthetic databases.

The Neon API key comes from an existing secure environment binding; it is never
accepted on the command line or printed. This script never deletes a database,
resets a branch, or connects to an arbitrary host. It refuses nonempty targets.
"""
import base64
import concurrent.futures
import hashlib
import json
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
import traceback
from urllib.error import HTTPError
from urllib.parse import parse_qsl, quote, unquote, urlencode, urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[1]
PROJECT = 'dark-cake-00195820'
BRANCH = 'br-damp-frog-bg62aab7'
ROLE = 'lifeos_synthetic_owner'
DIRECT = 'ep-royal-surf-bgxlm5qa.c-9.eu-central-1.aws.neon.tech'
POOLED = 'ep-royal-surf-bgxlm5qa-pooler.c-9.eu-central-1.aws.neon.tech'
TEST_DB = 'lifeos_synthetic_preview_app_test_20261205'
RESTORE_DB = 'lifeos_synthetic_preview_app_restore_20261205'
ARTIFACT_DB = 'lifeos_synthetic_artifact_restore_20261205'
ACCOUNT_DB = 'lifeos_synthetic_accounts_20261205'
ACCOUNT_BROWSER_DB = 'lifeos_synthetic_accounts_browser_20261205'
ACCOUNT_WORKSPACE_BROWSER_DB = 'lifeos_synthetic_workspace_browser_20261205'
ACCOUNT_BOUND_BROWSER_DB = 'lifeos_synthetic_bound_browser_20261205'
ACCOUNT_RECOVERY_BROWSER_DB = 'lifeos_synthetic_recovery_browser_20261205'
ACCOUNT_CODES_BROWSER_DB = 'lifeos_synthetic_recovery_codes_20261205'
APP_BROWSER_DB = 'lifeos_synthetic_full_browser_20261205'
APP_V1_BROWSER_DB = 'lifeos_synthetic_full_v1_20261205'
APP_FINAL_BROWSER_DB = 'lifeos_synthetic_full_final_20261205'
CA_BUNDLE = '/etc/ssl/certs/ca-certificates.crt'


class Refuse(Exception):
    pass


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def approved_env(env):
    if env.get('LIFEOS_SYNTHETIC_VERIFY_ENABLED') != '1':
        raise Refuse('explicit opt-in is missing')
    if env.get('NEON_PROJECT_ID') != PROJECT or not env.get('NEON_API_KEY'):
        raise Refuse('synthetic integration binding is missing')
    return env['NEON_API_KEY']


def validated_uri(raw, database, *, pooled):
    if database not in (TEST_DB, RESTORE_DB, ARTIFACT_DB, ACCOUNT_DB, ACCOUNT_BROWSER_DB, ACCOUNT_WORKSPACE_BROWSER_DB, ACCOUNT_BOUND_BROWSER_DB, ACCOUNT_RECOVERY_BROWSER_DB, ACCOUNT_CODES_BROWSER_DB, APP_BROWSER_DB, APP_V1_BROWSER_DB, APP_FINAL_BROWSER_DB) or not isinstance(raw, str):
        raise Refuse('unexpected synthetic target')
    if any(ord(c) < 33 or ord(c) > 126 for c in raw):
        raise Refuse('invalid connection format')
    try:
        p = urlsplit(raw)
        opts = parse_qsl(p.query, keep_blank_values=True, strict_parsing=True)
        host = POOLED if pooled else DIRECT
        valid = (p.scheme in ('postgres', 'postgresql') and p.hostname == host
                 and p.port in (None, 5432) and p.path == '/' + database
                 and p.username is not None and unquote(p.username, errors='strict') == ROLE
                 and bool(p.password) and p.netloc.count('@') == 1 and not p.fragment
                 and len(opts) == len(dict(opts))
                 and not (set(dict(opts)) - {'sslmode', 'channel_binding', 'sslrootcert'})
                 and dict(opts).get('sslmode', 'require') in ('require', 'verify-full')
                 and dict(opts).get('channel_binding', 'require') == 'require'
                 and dict(opts).get('sslrootcert', 'system') == 'system')
        if not valid:
            raise Refuse('connection identity or options did not match')
        netloc = p.netloc.rsplit('@', 1)[0] + '@' + host
        options = urlencode({'sslmode': 'verify-full', 'channel_binding': 'require',
                             'sslrootcert': CA_BUNDLE})
        return urlunsplit((p.scheme, netloc, p.path, options, ''))
    except (ValueError, UnicodeError):
        raise Refuse('invalid connection format') from None


def fetch_uri(api_key, database, *, pooled):
    query = urlencode({'branch_id': BRANCH, 'database_name': database,
                       'role_name': ROLE, 'pooled': str(pooled).lower()})
    url = 'https://console.neon.tech/api/v2/projects/' + PROJECT + '/connection_uri?' + query
    opener = build_opener(NoRedirect())
    request = Request(url, headers={'Authorization': 'Bearer ' + api_key, 'Accept': 'application/json'})
    with opener.open(request, timeout=20) as response:
        if response.status != 200:
            raise Refuse('Neon connection broker failed')
        blob = response.read(65537)
    if len(blob) > 65536:
        raise Refuse('Neon connection response was too large')
    payload = json.loads(blob)
    return validated_uri(payload.get('uri'), database, pooled=pooled)


def verified_connection(psycopg, uri, database):
    conn = psycopg.connect(uri, connect_timeout=20)
    try:
        if not conn.pgconn.ssl_in_use:
            raise Refuse('client TLS is not active')
        with conn.cursor() as cur:
            cur.execute('SELECT current_database(),current_user')
            if cur.fetchone() != (database, ROLE):
                raise Refuse('connected identity did not match')
        return conn
    except BaseException:
        conn.close()
        raise


def assert_empty(conn):
    with conn.cursor() as cur:
        cur.execute("SELECT nspname FROM pg_catalog.pg_namespace WHERE nspname NOT IN ('pg_catalog','information_schema','public') AND nspname NOT LIKE 'pg_toast%' AND nspname NOT LIKE 'pg_temp%'")
        if cur.fetchall():
            raise Refuse('synthetic target has an existing schema')
        cur.execute("SELECT count(*) FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','S','f')")
        if cur.fetchone()[0] != 0:
            raise Refuse('synthetic target has existing relations')
    conn.rollback()


def available_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


def request(port, method, path, *, username=None, password=None, token=None, body=None):
    headers = {}
    if username is not None:
        basic = base64.b64encode((username + ':' + password).encode()).decode('ascii')
        headers['Authorization'] = 'Basic ' + basic
    if token is not None:
        headers['X-LifeOS-Token'] = token
    data = None
    if body is not None:
        data = json.dumps(body, separators=(',', ':')).encode()
        headers['Content-Type'] = 'application/json'
    req = Request('http://127.0.0.1:' + str(port) + path, data=data, headers=headers, method=method)
    opener = build_opener(ProxyHandler({}), NoRedirect())
    try:
        with opener.open(req, timeout=30) as response:
            status, data = response.status, response.read()
    except HTTPError as exc:
        status, data = exc.code, exc.read()
    try:
        parsed = json.loads(data) if data else None
    except (ValueError, UnicodeError):
        parsed = None
    return status, parsed


def launch(port, pooled_uri, marker, username, password, token, *, database=TEST_DB):
    if database not in (TEST_DB, APP_BROWSER_DB, APP_V1_BROWSER_DB, APP_FINAL_BROWSER_DB):
        raise Refuse('unapproved synthetic app database')
    env = {'PATH': os.defpath, 'LANG': 'C.UTF-8', 'PYTHONUNBUFFERED': '1',
           'PYTHONDONTWRITEBYTECODE': '1', 'PORT': str(port),
           'LIFEOS_SYNTHETIC_NEON_ENABLED': '1',
           'LIFEOS_SYNTHETIC_NEON_EXPECTED_HOST': POOLED,
           'LIFEOS_SYNTHETIC_NEON_EXPECTED_DATABASE': database,
           'LIFEOS_SYNTHETIC_NEON_EXPECTED_USER': ROLE,
           'LIFEOS_SYNTHETIC_NEON_EXPECTED_PROJECT': PROJECT,
           'LIFEOS_SYNTHETIC_NEON_MARKER': marker,
           'LIFEOS_SYNTHETIC_NEON_URL': pooled_uri,
           'LIFEOS_DEMO_USERNAME': username, 'LIFEOS_DEMO_PASSWORD': password,
           'LIFEOS_DEMO_TOKEN': token}
    return subprocess.Popen([sys.executable, '-u', str(ROOT / 'scripts' / 'run_synthetic_neon_preview.py')],
                            cwd=ROOT, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def stop(process):
    if process and process.poll() is None:
        process.terminate()
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=10)


def wait_ready(process, port, username, password, token):
    for _ in range(120):
        if process.poll() is not None:
            raise Refuse('synthetic app exited before readiness')
        try:
            status, data = request(port, 'GET', '/api/state', username=username, password=password, token=token)
            if status == 200 and isinstance(data, dict):
                return data
        except OSError:
            pass
        time.sleep(0.5)
    raise Refuse('synthetic app did not become ready')


def seed_guard(conn, marker):
    digest = hashlib.sha256(marker.encode('ascii')).hexdigest()
    with conn.cursor() as cur:
        cur.execute('CREATE SCHEMA lifeos_synthetic_guard')
        cur.execute('CREATE TABLE lifeos_synthetic_guard.identity (project_id text NOT NULL, marker_sha256 text NOT NULL)')
        cur.execute('INSERT INTO lifeos_synthetic_guard.identity(project_id,marker_sha256) VALUES (%s,%s)', (PROJECT, digest))
    conn.commit()


def verify_app(pool_uri, direct_uri, psycopg):
    from psycopg.types.json import Jsonb
    marker = secrets.token_urlsafe(36)
    username, password, token = 'synthetic_' + secrets.token_hex(6), secrets.token_urlsafe(32), secrets.token_urlsafe(32)
    first, second = available_port(), available_port()
    while second == first:
        second = available_port()
    one = two = None
    with verified_connection(psycopg, direct_uri, TEST_DB) as conn:
        assert_empty(conn)
        seed_guard(conn, marker)
    try:
        one = launch(first, pool_uri, marker, username, password, token)
        initial = wait_ready(one, first, username, password, token)
        if initial != {'revision': 0, 'data': None}:
            raise Refuse('synthetic app target was not empty')
        two = launch(second, pool_uri, marker, username, password, token)
        if wait_ready(two, second, username, password, token) != initial:
            raise Refuse('fresh app instances did not agree')
        if request(first, 'GET', '/api/state')[0] != 401:
            raise Refuse('unauthenticated state access was not refused')
        if request(first, 'GET', '/api/state', username=username, password=password, token='invalid')[0] != 401:
            raise Refuse('invalid sync token was not refused')
        initial_data = {'version': 1, 'sessions': [{'id': 'synthetic-app-1', 'name': 'Study'}], 'events': [], 'todos': []}
        status, saved = request(first, 'PUT', '/api/state', username=username, password=password, token=token,
                                body={'revision': 0, 'data': initial_data})
        if status != 200 or saved.get('revision') != 1:
            raise Refuse('initial synthetic save was not confirmed')
        barrier = threading.Barrier(2)
        def writer(port, label):
            value = dict(initial_data, winner=label)
            barrier.wait(timeout=10)
            begin = time.monotonic()
            status, body = request(port, 'PUT', '/api/state', username=username, password=password, token=token,
                                   body={'revision': 1, 'data': value})
            return status, body, begin, time.monotonic(), value
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            futures = [pool.submit(writer, first, 'synthetic-a'), pool.submit(writer, second, 'synthetic-b')]
            results = [f.result(timeout=45) for f in futures]
        if sorted(r[0] for r in results) != [200, 409] or not (results[0][2] < results[1][3] and results[1][2] < results[0][3]):
            raise Refuse('concurrent app save conflict was not safely handled')
        winner = next(r[4] for r in results if r[0] == 200)
        for port in (first, second):
            status, value = request(port, 'GET', '/api/state', username=username, password=password, token=token)
            if status != 200 or value != {'revision': 2, 'data': winner}:
                raise Refuse('app instances did not synchronize')
        prefs = {'durations': {'study': {'minutes': 30}}}
        status, result = request(first, 'PUT', '/api/preferences/v89', username=username, password=password, token=token,
                                 body={'revision': 0, 'preferences': prefs})
        if status != 200 or result.get('revision') != 1:
            raise Refuse('synthetic preferences save was not confirmed')
        with verified_connection(psycopg, direct_uri, TEST_DB) as conn:
            with conn.cursor() as cur:
                cur.execute('INSERT INTO lifeos.calendar_audit(id,entry) VALUES (%s,%s)',
                            ('synthetic-audit-1', Jsonb({'fixture': 'synthetic-only'})))
            conn.commit()
        stop(one); one = None
        stop(two); two = None
        one = launch(first, pool_uri, marker, username, password, token)
        if wait_ready(one, first, username, password, token) != {'revision': 2, 'data': winner}:
            raise Refuse('synthetic state did not survive app restart')
        status, value = request(first, 'GET', '/api/preferences/v89', username=username, password=password, token=token)
        if status != 200 or value != {'revision': 1, 'preferences': prefs}:
            raise Refuse('synthetic preferences did not survive app restart')
        return {'state': winner, 'preferences': prefs, 'marker': marker}
    finally:
        stop(one)
        stop(two)


def pgpass_escape(value):
    if '\n' in value or '\r' in value or '\x00' in value:
        raise Refuse('invalid PostgreSQL authentication format')
    return value.replace('\\', '\\\\').replace(':', '\\:')


def pg_environment(direct_uri, passfile):
    parsed = urlsplit(direct_uri)
    password = unquote(parsed.password or '', errors='strict')
    if not password:
        raise Refuse('PostgreSQL password is unavailable')
    lines = [':'.join(map(pgpass_escape, (DIRECT, '5432', db, ROLE, password)))
             for db in (TEST_DB, RESTORE_DB)]
    fd = os.open(passfile, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    with os.fdopen(fd, 'w') as stream:
        stream.write('\n'.join(lines) + '\n')
    return {'PATH': os.environ.get('PATH', os.defpath), 'LANG': 'C.UTF-8',
            'PGHOST': DIRECT, 'PGPORT': '5432', 'PGUSER': ROLE,
            'PGPASSFILE': str(passfile), 'PGSSLMODE': 'verify-full',
            'PGSSLROOTCERT': '/etc/ssl/certs/ca-certificates.crt', 'PGCHANNELBINDING': 'require'}


def source_rows(conn):
    with conn.cursor() as cur:
        cur.execute("SELECT nspname FROM pg_catalog.pg_namespace WHERE nspname NOT IN ('pg_catalog','information_schema') AND nspname NOT LIKE 'pg_toast%' AND nspname NOT LIKE 'pg_temp%' ORDER BY nspname")
        schemas = {row[0] for row in cur.fetchall()}
        if schemas != {'public', 'lifeos', 'lifeos_synthetic_guard'}:
            raise Refuse('synthetic source has unexpected schemas')
        cur.execute("SELECT count(*) FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m','S','f')")
        if cur.fetchone()[0] != 0:
            raise Refuse('synthetic source has unexpected public relations')
        result = []
        for query in ('SELECT id,revision,payload FROM lifeos.state ORDER BY id',
                      'SELECT id,revision,payload FROM lifeos.personal_preferences ORDER BY id',
                      'SELECT sequence,id,entry FROM lifeos.calendar_audit ORDER BY sequence',
                      'SELECT project_id,marker_sha256 FROM lifeos_synthetic_guard.identity',
                      'SELECT last_value,is_called FROM lifeos.calendar_audit_sequence_seq',
                      "SELECT n.nspname,c.relname,c.relkind FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('lifeos','lifeos_synthetic_guard') AND c.relkind IN ('r','p','v','m','S','f') ORDER BY 1,2",
                      "SELECT n.nspname,c.relname,a.attname,pg_catalog.format_type(a.atttypid,a.atttypmod),a.attnotnull FROM pg_catalog.pg_attribute a JOIN pg_catalog.pg_class c ON c.oid=a.attrelid JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('lifeos','lifeos_synthetic_guard') AND a.attnum>0 AND NOT a.attisdropped ORDER BY 1,2,a.attnum",
                      "SELECT n.nspname,c.relname,con.conname,con.contype,pg_catalog.pg_get_constraintdef(con.oid) FROM pg_catalog.pg_constraint con JOIN pg_catalog.pg_class c ON c.oid=con.conrelid JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('lifeos','lifeos_synthetic_guard') ORDER BY 1,2,3"):
            cur.execute(query)
            result.append(cur.fetchall())
    conn.rollback()
    return result


def backup_and_restore(psycopg, direct_test, direct_restore):
    dump = shutil.which('pg_dump')
    restore = shutil.which('pg_restore')
    if not dump or not restore:
        raise Refuse('PostgreSQL backup tools are unavailable')
    with verified_connection(psycopg, direct_test, TEST_DB) as conn:
        expected = source_rows(conn)
    with verified_connection(psycopg, direct_restore, RESTORE_DB) as conn:
        assert_empty(conn)
    with tempfile.TemporaryDirectory(prefix='lifeos-synthetic-neon-restore-') as directory:
        root = Path(directory)
        os.chmod(root, 0o700)
        archive = root / 'synthetic-only.dump'
        env = pg_environment(direct_test, root / 'pgpass')
        subprocess.run([dump, '--format=custom', '--no-owner', '--no-acl', '--schema=lifeos',
                        '--schema=lifeos_synthetic_guard', '--file=' + str(archive), '--dbname=' + TEST_DB],
                       env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120, check=True)
        if not archive.is_file() or archive.stat().st_size == 0:
            raise Refuse('synthetic backup was empty')
        before = hashlib.sha256(archive.read_bytes()).hexdigest()
        with verified_connection(psycopg, direct_restore, RESTORE_DB) as conn:
            assert_empty(conn)
        subprocess.run([restore, '--exit-on-error', '--no-owner', '--no-acl',
                        '--dbname=' + RESTORE_DB, str(archive)], env=env,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120, check=True)
        if hashlib.sha256(archive.read_bytes()).hexdigest() != before:
            raise Refuse('synthetic backup changed during restore')
        with verified_connection(psycopg, direct_restore, RESTORE_DB) as conn:
            actual = source_rows(conn)
        if actual != expected:
            raise Refuse('restored synthetic application rows did not match')


def print_safe_diagnostic(exc):
    """Log only fixed labels and this script's function names / line numbers."""
    kinds = {'Refuse', 'OperationalError', 'ProgrammingError', 'InterfaceError',
             'AttributeError', 'TypeError', 'ValueError', 'TimeoutError'}
    kind = type(exc).__name__
    print('Failure class: ' + (kind if kind in kinds else 'other'), file=sys.stderr)
    frames = []
    for frame in traceback.extract_tb(exc.__traceback__):
        if Path(frame.filename).resolve() == Path(__file__).resolve():
            if frame.name.replace('_', '').isalnum() and len(frame.name) < 80:
                frames.append(frame.name + ':' + str(frame.lineno))
    if frames:
        print('Verifier frames: ' + ', '.join(frames), file=sys.stderr)
    reasons = {'client TLS is not active', 'connected identity did not match',
               'synthetic target has an existing schema',
               'synthetic target has existing relations'}
    if isinstance(exc, Refuse) and str(exc) in reasons:
        print('Guard refusal: ' + str(exc), file=sys.stderr)
    error_text = str(exc).lower()
    labels = (('root certificate file', 'trusted root unavailable'),
              ('certificate verify failed', 'certificate verification failed'),
              ('channel binding', 'channel binding failed'),
              ('password authentication failed', 'database authentication failed'),
              ('connection refused', 'network connection refused'),
              ('could not translate host name', 'hostname resolution failed'),
              ('timed out', 'network timeout'))
    for needle, label in labels:
        if needle in error_text:
            print('Failure category: ' + label, file=sys.stderr)
            break


def main():
    stage = 'configuration'
    try:
        api_key = approved_env(os.environ)
        stage = 'connection setup'
        direct_test = fetch_uri(api_key, TEST_DB, pooled=False)
        pool_test = fetch_uri(api_key, TEST_DB, pooled=True)
        direct_restore = fetch_uri(api_key, RESTORE_DB, pooled=False)
        del api_key
        os.environ.pop('NEON_API_KEY', None)
        import psycopg
        stage = 'empty restore target'
        with verified_connection(psycopg, direct_restore, RESTORE_DB) as conn:
            assert_empty(conn)
        stage = 'application synchronization and restart'
        verify_app(pool_test, direct_test, psycopg)
        print('PASS: client TLS, synthetic app authentication, synchronization, conflict handling and restart.')
        stage = 'backup and restore'
        backup_and_restore(psycopg, direct_test, direct_restore)
        print('PASS: synthetic app database backup restored to an independent empty database.')
        print('NOTE: multi-account isolation and production recovery remain unverified.')
        return 0
    except Exception as exc:
        # Never print an exception, request header, database URL or credential.
        print('Synthetic Neon verification failed at: ' + stage + '; details withheld.', file=sys.stderr)
        print_safe_diagnostic(exc)
        return 1


if __name__ == '__main__':
    sys.exit(main())
