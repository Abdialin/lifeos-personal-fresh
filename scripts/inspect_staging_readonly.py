"""One-shot, read-only metadata probe for the named Render staging database.

Draft only. Never run this against personal data without the user's specific
inspection authorization. A provider-managed internal URL is required. The
probe prints booleans about two known table shapes, never rows or credentials.
"""
import json
import os
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import unquote, urlsplit

INSTANCE = 'dpg-dbo1743rjlhs73a52qrg-a'
DATABASE = 'lifeos_personal_staging_disposable'
USER = 'lifeos_personal'


class Refuse(Exception):
    pass


def checked_config(env):
    if env.get('LIFEOS_STAGING_INSPECTION_ENABLED') != 'read-only-metadata':
        raise Refuse()
    url = env.get('LIFEOS_STAGING_INSPECTION_URL', '')
    expected_host = env.get('LIFEOS_STAGING_INSPECTION_HOST', '')
    if not url or expected_host != INSTANCE or any(ord(char) < 33 or ord(char) > 126 for char in url):
        raise Refuse()
    try:
        parsed = urlsplit(url)
        valid = (parsed.scheme in ('postgres', 'postgresql') and parsed.hostname == expected_host
                 and expected_host.split('.')[0] == INSTANCE and parsed.port in (None, 5432)
                 and parsed.path == '/' + DATABASE and parsed.username is not None
                 and unquote(parsed.username, errors='strict') == USER and bool(parsed.password)
                 and parsed.netloc.count('@') == 1 and not parsed.query and not parsed.fragment)
        port = env.get('PORT', '8080')
        valid = valid and port.isascii() and port.isdecimal() and 1 <= int(port) <= 65535
    except (ValueError, UnicodeError):
        raise Refuse() from None
    if not valid:
        raise Refuse()
    return url, int(port)


def inspect(url, connect):
    with connect(url, connect_timeout=10,
                 options='-c default_transaction_read_only=on -c statement_timeout=5000 -c lock_timeout=1000') as conn:
        with conn.cursor() as cur:
            cur.execute('SET TRANSACTION READ ONLY')
            cur.execute("SELECT current_database(), current_user, current_setting('transaction_read_only')")
            identity = cur.fetchone()
            if identity != (DATABASE, USER, 'on'):
                raise Refuse()
            cur.execute("SELECT EXISTS (SELECT 1 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n "
                        "ON n.oid=c.relnamespace WHERE n.nspname='lifeos' AND c.relname='state' AND c.relkind IN ('r','p'))")
            modern_table = cur.fetchone()[0]
            cur.execute("SELECT EXISTS (SELECT 1 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n "
                        "ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='state' AND c.relkind IN ('r','p'))")
            legacy_table = cur.fetchone()[0]
            modern_rows = legacy_rows = None
            if modern_table:
                cur.execute('SELECT EXISTS (SELECT 1 FROM lifeos.state LIMIT 1)')
                modern_rows = cur.fetchone()[0]
            if legacy_table:
                cur.execute('SELECT EXISTS (SELECT 1 FROM public.state LIMIT 1)')
                legacy_rows = cur.fetchone()[0]
        conn.rollback()
    return {'modern_state_table': bool(modern_table), 'modern_state_has_rows': modern_rows,
            'legacy_state_table': bool(legacy_table), 'legacy_state_has_rows': legacy_rows}


class HealthOnly(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(204)
        self.end_headers()
    def do_POST(self):
        self.send_error(404)
    def log_message(self, *_):
        pass


def main():
    try:
        url, port = checked_config(os.environ)
        # Do not let inherited libpq / credential settings influence the probe.
        os.environ.clear()
        os.environ.update({'PATH': os.defpath, 'LANG': 'C.UTF-8'})
        import psycopg
        result = inspect(url, psycopg.connect)
        del url
        print('Staging metadata probe: ' + json.dumps(result, sort_keys=True), flush=True)
    except Exception:
        print('Staging metadata probe refused or unavailable; no details logged.', file=sys.stderr, flush=True)
        raise SystemExit(1) from None
    HTTPServer(('0.0.0.0', port), HealthOnly).serve_forever()


if __name__ == '__main__':
    main()
