"""Fail-closed configuration for a separate PostgreSQL account database."""
import hashlib
import hmac
import re
from urllib.parse import parse_qsl, unquote, urlsplit

DB_NAME = re.compile(r'[a-z][a-z0-9_]{2,62}\Z')
LOCAL_TEST_DB = re.compile(r'lifeos_account_test_[a-f0-9]{12}\Z')
ROOTS = frozenset(('system', '/etc/ssl/certs/ca-certificates.crt'))


def _identity(parsed):
    host = parsed.hostname or ''
    labels = host.split('.')
    labels[0] = labels[0].removesuffix('-pooler')
    return ('.'.join(labels), parsed.port or 5432, parsed.path[1:])


def validate_account_url(url, legacy_url, expected_host, expected_database, expected_user,
                         *, allow_disposable_local=False):
    """Return public identity only; never return or print connection credentials."""
    if not isinstance(url, str) or not url or len(url) > 8192 or any(ord(c) < 33 or ord(c) > 126 for c in url) or re.search(r'%(?![0-9A-Fa-f]{2})', url):
        raise ValueError('Invalid account database configuration')
    if not isinstance(expected_host, str) or not expected_host or expected_host != expected_host.lower():
        raise ValueError('Account database host must be explicitly configured')
    if not isinstance(expected_database, str) or not DB_NAME.fullmatch(expected_database):
        raise ValueError('Account database name must be explicitly configured')
    if not isinstance(expected_user, str) or not expected_user:
        raise ValueError('Account database user must be explicitly configured')
    try:
        parsed = urlsplit(url)
        opts = parse_qsl(parsed.query, keep_blank_values=True, strict_parsing=True)
        options = dict(opts)
        if (parsed.scheme not in ('postgres', 'postgresql') or parsed.hostname != expected_host
                or parsed.port not in (None, 5432) or parsed.path != '/' + expected_database
                or parsed.username is None or unquote(parsed.username, errors='strict') != expected_user
                or not parsed.password or parsed.netloc.count('@') != 1 or parsed.fragment
                or len(options) != len(opts)
                or set(options) - {'sslmode', 'sslrootcert', 'channel_binding'}):
            raise ValueError('Account database identity or options did not match')
        local = parsed.hostname in ('localhost', '127.0.0.1')
        if local:
            if not allow_disposable_local or not LOCAL_TEST_DB.fullmatch(expected_database) or options:
                raise ValueError('Only a dedicated disposable local account database is allowed')
        elif not (expected_database.startswith('lifeos_synthetic_')
                  and options.get('sslmode') == 'verify-full' and options.get('channel_binding') == 'require'
                  and options.get('sslrootcert') in ROOTS):
            raise ValueError('Verified TLS and channel binding are required')
        if legacy_url:
            legacy = urlsplit(legacy_url)
            if legacy.scheme not in ('postgres', 'postgresql') or not legacy.hostname or not legacy.path:
                raise ValueError('Legacy database identity cannot be verified')
            if _identity(parsed) == _identity(legacy) or parsed.path == legacy.path:
                raise ValueError('Account and legacy databases must be separate')
        return {'host': parsed.hostname, 'database': expected_database, 'user': expected_user,
                'local_disposable': local}
    except (ValueError, UnicodeError):
        raise ValueError('Account database configuration was refused') from None



def validate_remote_guard(conn, project, marker):
    """Refuse a remote database unless its independently seeded identity matches."""
    if (not isinstance(project, str) or not re.fullmatch(r'[a-z0-9][a-z0-9-]{2,62}', project)
            or not isinstance(marker, str) or not re.fullmatch(r'[A-Za-z0-9_-]{32,128}', marker)):
        raise ValueError('Synthetic database identity is missing')
    digest = hashlib.sha256(marker.encode('ascii')).hexdigest()
    with conn.cursor() as cur:
        cur.execute('SELECT project_id,marker_sha256 FROM lifeos_synthetic_guard.identity LIMIT 2')
        rows = cur.fetchall()
    if (len(rows) != 1 or rows[0][0] != project or not isinstance(rows[0][1], str)
            or not hmac.compare_digest(rows[0][1], digest)):
        raise ValueError('Synthetic database identity did not match')

def build_postgres_boundary(env, legacy_url=''):
    """Open an existing isolated account schema; never initialize or migrate it."""
    try:
        forbidden = ('PGHOST', 'PGHOSTADDR', 'PGPORT', 'PGDATABASE', 'PGUSER', 'PGPASSWORD',
                     'PGSERVICE', 'PGSERVICEFILE', 'PGOPTIONS', 'PGSSLMODE', 'PGSSLROOTCERT',
                     'PGCHANNELBINDING', 'PGREQUIRESSL', 'PGSSLKEY', 'PGSSLCERT')
        if any(env.get(name) for name in forbidden):
            raise ValueError('Inherited PostgreSQL overrides are not allowed')
        account_url = env.get('LIFEOS_ACCOUNT_DATABASE_URL', '')
        identity = validate_account_url(account_url, legacy_url,
            env.get('LIFEOS_ACCOUNT_EXPECTED_HOST', ''), env.get('LIFEOS_ACCOUNT_EXPECTED_DATABASE', ''),
            env.get('LIFEOS_ACCOUNT_EXPECTED_USER', ''),
            allow_disposable_local=env.get('LIFEOS_TEST_DISPOSABLE_POSTGRES') == '1')
        project = env.get('LIFEOS_ACCOUNT_EXPECTED_PROJECT', '')
        marker = env.get('LIFEOS_ACCOUNT_SYNTHETIC_MARKER', '')
        if not identity['local_disposable'] and (not project or not marker):
            raise ValueError('Synthetic database identity is required')
        rate_secret = env.get('LIFEOS_ACCOUNT_RATE_SECRET', '')
        if not isinstance(rate_secret, str) or not 32 <= len(rate_secret.encode('utf-8')) <= 512:
            raise ValueError('A secret rate-limit key is required')
        if rate_secret in (env.get('LIFEOS_PASSWORD'), env.get('LIFEOS_TOKEN')):
            raise ValueError('Account rate-limit key must be separate')
        import psycopg
        from personal_account_postgres_v1 import AccountStore
        from personal_account_api_postgres_v1 import PostgresAccountApi, ROUTES, MAX_REQUEST
        from personal_account_http_v117 import AccountBoundary

        def connect():
            conn = psycopg.connect(account_url, connect_timeout=10)
            try:
                if not identity['local_disposable'] and not conn.pgconn.ssl_in_use:
                    raise RuntimeError('Account database TLS is required')
                with conn.cursor() as cur:
                    cur.execute('SELECT current_database(),current_user')
                    if cur.fetchone() != (identity['database'], identity['user']):
                        raise RuntimeError('Account database identity did not match')
                if not identity['local_disposable']:
                    validate_remote_guard(conn, project, marker)
                conn.rollback()
                return conn
            except Exception:
                conn.close()
                raise

        store = AccountStore(connect)
        store.verify_schema()
        api = PostgresAccountApi(store, rate_secret.encode('utf-8'))
        return AccountBoundary(None, env.get('LIFEOS_ACCOUNT_API_ORIGIN', ''), api=api, routes=ROUTES, max_request=MAX_REQUEST)
    except Exception:
        # Connection errors may contain credentials, URLs or sensitive records.
        raise RuntimeError('Account backend initialization was refused; inspect configuration securely') from None
