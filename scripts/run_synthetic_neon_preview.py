"""Fail-closed launcher for a separately reviewed, synthetic-only Neon test.

This is NOT a production launcher or a provisioning tool. An operator must first
verify the newly created free project's identity in Neon's control plane and
create its synthetic marker by a separately reviewed procedure. No personal
records, existing project, or existing service may be used. The marker is an
extra guard, not proof of provider identity or multi-user account isolation.
"""
import hashlib
import hmac
import os
from pathlib import Path
import re
import sys
import tempfile
from urllib.parse import parse_qsl, unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
HOST_RE = re.compile(r'(?=.{1,253}\Z)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+neon\.tech\Z')
DB_RE = re.compile(r'lifeos_synthetic_[a-z0-9_]{1,39}\Z')
USER_RE = re.compile(r'[a-z][a-z0-9_]{0,62}\Z')
PROJECT_RE = re.compile(r'[a-z0-9][a-z0-9-]{2,62}\Z')
MARKER_RE = re.compile(r'[A-Za-z0-9_-]{32,128}\Z')


class Refuse(Exception):
    """Generic refusal; never put connection details in this exception."""


def config(env):
    if env.get('LIFEOS_SYNTHETIC_NEON_ENABLED') != '1':
        raise Refuse()
    host = env.get('LIFEOS_SYNTHETIC_NEON_EXPECTED_HOST', '')
    database = env.get('LIFEOS_SYNTHETIC_NEON_EXPECTED_DATABASE', '')
    user = env.get('LIFEOS_SYNTHETIC_NEON_EXPECTED_USER', '')
    project = env.get('LIFEOS_SYNTHETIC_NEON_EXPECTED_PROJECT', '')
    marker = env.get('LIFEOS_SYNTHETIC_NEON_MARKER', '')
    url = env.get('LIFEOS_SYNTHETIC_NEON_URL', '')
    if not (HOST_RE.fullmatch(host) and DB_RE.fullmatch(database) and USER_RE.fullmatch(user)
            and PROJECT_RE.fullmatch(project) and MARKER_RE.fullmatch(marker)):
        raise Refuse()
    if not url or any(ord(char) < 33 or ord(char) > 126 for char in url) or re.search(r'%(?![0-9A-Fa-f]{2})', url):
        raise Refuse()
    try:
        parsed = urlsplit(url)
        options = parse_qsl(parsed.query, keep_blank_values=True, strict_parsing=True)
        valid = (parsed.scheme in ('postgres', 'postgresql') and parsed.hostname == host
                 and parsed.port in (None, 5432) and parsed.path == '/' + database
                 and parsed.fragment == '' and parsed.username is not None
                 and unquote(parsed.username, errors='strict') == user
                 and parsed.password is not None and bool(unquote(parsed.password, errors='strict'))
                 and parsed.netloc.count('@') == 1 and len(options) == 3
                 and len(dict(options)) == 3
                 and dict(options).get('sslmode') == 'verify-full'
                 and dict(options).get('channel_binding') == 'require'
                 and dict(options).get('sslrootcert') in (
                     'system', '/etc/ssl/certs/ca-certificates.crt'))
    except (ValueError, UnicodeError):
        raise Refuse() from None
    if not valid:
        raise Refuse()
    # Refuse reuse of a database already configured in this environment.
    for key in ('LIFEOS_DATABASE_URL', 'DATABASE_URL'):
        existing_url = env.get(key, '')
        if existing_url:
            try:
                if urlsplit(existing_url).hostname == host:
                    raise Refuse()
            except ValueError:
                raise Refuse() from None
    name = env.get('LIFEOS_DEMO_USERNAME', '')
    password = env.get('LIFEOS_DEMO_PASSWORD', '')
    token = env.get('LIFEOS_DEMO_TOKEN', '')
    if not (6 <= len(name) <= 128 and 24 <= len(password) <= 256 and 24 <= len(token) <= 256):
        raise Refuse()
    if any(ord(char) < 33 or ord(char) > 126 for value in (name, password, token) for char in value):
        raise Refuse()
    if len({name, password, token}) != 3:
        raise Refuse()
    for demo, existing in ((name, 'LIFEOS_USERNAME'), (password, 'LIFEOS_PASSWORD'), (token, 'LIFEOS_TOKEN')):
        if env.get(existing) and demo == env[existing]:
            raise Refuse()
    port = env.get('PORT', '8080')
    if not port.isascii() or not port.isdecimal() or not 1 <= int(port) <= 65535:
        raise Refuse()
    return {'url': url, 'project': project, 'marker': marker, 'database': database,
            'user': user, 'name': name, 'password': password, 'token': token, 'port': port}


def demo_environment(cfg, directory):
    return {
        'PATH': os.defpath, 'LANG': 'C.UTF-8', 'PYTHONUNBUFFERED': '1',
        'PYTHONDONTWRITEBYTECODE': '1', 'PORT': cfg['port'],
        'LIFEOS_DB': str(Path(directory) / 'unused-synthetic.sqlite3'),
        'LIFEOS_DATABASE_URL': cfg['url'], 'LIFEOS_ACCOUNT_API_ENABLED': '0',
        'LIFEOS_BETA_ACCOUNT_ENABLED': '0',
        'LIFEOS_USERNAME': cfg['name'], 'LIFEOS_PASSWORD': cfg['password'], 'LIFEOS_TOKEN': cfg['token'],
    }


def check_marker(cfg, connect):
    # One read-only transaction; never create or repair the marker here.
    expected = hashlib.sha256(cfg['marker'].encode('ascii')).hexdigest()
    with connect(cfg['url'], connect_timeout=10) as conn:
        with conn.cursor() as cursor:
            cursor.execute('SET TRANSACTION READ ONLY')
            cursor.execute('SELECT project_id, marker_sha256, current_database(), current_user '
                           'FROM lifeos_synthetic_guard.identity LIMIT 2')
            rows = cursor.fetchall()
        conn.rollback()
    if len(rows) != 1 or len(rows[0]) != 4:
        raise Refuse()
    project, digest, database, user = rows[0]
    if not (project == cfg['project'] and database == cfg['database'] and user == cfg['user']
            and isinstance(digest, str) and re.fullmatch(r'[0-9a-f]{64}', digest)
            and hmac.compare_digest(digest, expected)):
        raise Refuse()


def main():
    try:
        cfg = config(os.environ)
        # A non-demo checkout must never be launched by this tool.
        if not (ROOT / 'synthetic_preview_bootstrap.js').is_file():
            raise Refuse()
        if 'Synthetic test Preview' not in (ROOT / 'lifeos_browser_login_v153.py').read_text(encoding='utf-8'):
            raise Refuse()
        if 'Synthetic test data only' not in (ROOT / 'index.html').read_text(encoding='utf-8'):
            raise Refuse()
        directory = tempfile.mkdtemp(prefix='lifeos-synthetic-neon-')
        env = demo_environment(cfg, directory)
        # Remove inherited PG*, database, cloud, account and calendar variables
        # before libpq opens its read-only identity connection as well as exec.
        os.environ.clear()
        os.environ.update(env)
        import psycopg
        check_marker(cfg, psycopg.connect)
        os.chdir(ROOT)
        os.execve(sys.executable, [sys.executable, '-u', str(ROOT / 'server.py')], env)
    except Exception:
        # Drivers may include a URL, username or password in exception messages.
        print('Synthetic Neon startup refused; inspect the configuration securely.', file=sys.stderr)
        raise SystemExit(1) from None


if __name__ == '__main__':
    main()
