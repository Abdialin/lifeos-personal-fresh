"""Fail-closed account database identity and TLS configuration tests."""
import hashlib
import secrets
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from urllib.parse import quote

from personal_account_pg_config_v1 import validate_account_url, build_postgres_boundary, validate_remote_guard


def url(host='ep-synthetic.eu-central-1.aws.neon.tech', database='lifeos_synthetic_accounts',
        query='sslmode=verify-full&channel_binding=require&sslrootcert=system'):
    return 'postgresql://synthetic_owner:' + quote(secrets.token_urlsafe(24)) + '@' + host + '/' + database + ('?' + query if query else '')


class AccountConfigTests(unittest.TestCase):
    def test_remote_requires_exact_identity_and_verified_tls(self):
        host, database, user = 'ep-synthetic.eu-central-1.aws.neon.tech', 'lifeos_synthetic_accounts', 'synthetic_owner'
        valid = url(host, database)
        identity = validate_account_url(valid, '', host, database, user)
        self.assertEqual(identity, {'host': host, 'database': database, 'user': user, 'local_disposable': False})
        with self.assertRaises(ValueError):
            validate_account_url(url(host, 'personal_data'), '', host, 'personal_data', user)
        for change in (lambda s: s.replace(host, 'other.neon.tech'),
                       lambda s: s.replace('sslmode=verify-full', 'sslmode=require'),
                       lambda s: s.replace('channel_binding=require', 'channel_binding=disable'),
                       lambda s: s.replace('sslrootcert=system', 'sslrootcert=/tmp/ca'),
                       lambda s: s + '&hostaddr=127.0.0.1',
                       lambda s: s + '&sslmode=verify-full',
                       lambda s: s + '#fragment',
                       lambda s: s.replace('/lifeos_synthetic_accounts?', '/production?')):
            with self.subTest(change=change), self.assertRaises(ValueError):
                validate_account_url(change(valid), '', host, database, user)

    def test_render_synthetic_config_keeps_strict_tls_and_identity(self):
        # Parser-only synthetic examples: no Render connection is attempted.
        # Actual provider support for certificate verification and channel
        # binding must be established against an isolated Render database.
        host = 'dpg-synthetic.frankfurt-postgres.render.com'
        database, user = 'lifeos_synthetic_accounts', 'synthetic_owner'
        valid = url(host, database)
        self.assertEqual(validate_account_url(valid, '', host, database, user),
                         {'host': host, 'database': database, 'user': user, 'local_disposable': False})
        for query in ('sslmode=require',
                      'sslmode=verify-full&sslrootcert=system',
                      'sslmode=verify-full&channel_binding=disable&sslrootcert=system'):
            with self.subTest(query=query), self.assertRaises(ValueError):
                validate_account_url(url(host, database, query), '', host, database, user)
        with self.assertRaises(ValueError):
            validate_account_url(valid, '', 'other.' + host, database, user)

    def test_legacy_database_cannot_be_reused_through_pooler_or_alias(self):
        host, database, user = 'ep-synthetic.eu-central-1.aws.neon.tech', 'lifeos_synthetic_accounts', 'synthetic_owner'
        account_url = url(host, database)
        for legacy in (url(host + '.invalid', database),
                       url(host.replace('ep-synthetic.', 'ep-synthetic-pooler.'), database),
                       url(host, database)):
            with self.assertRaises(ValueError):
                validate_account_url(account_url, legacy, host, database, user)
        self.assertEqual(validate_account_url(account_url, url(host, 'other_legacy'), host, database, user)['database'], database)

    def test_remote_guard_requires_exactly_one_matching_identity(self):
        marker = secrets.token_urlsafe(36)
        project = 'synthetic-project-123'
        digest = hashlib.sha256(marker.encode()).hexdigest()
        class Cursor:
            def __init__(self, rows): self.rows = rows
            def __enter__(self): return self
            def __exit__(self, *args): pass
            def execute(self, query): self.query = query
            def fetchall(self): return self.rows
        class Connection:
            def __init__(self, rows): self.rows = rows
            def cursor(self): return Cursor(self.rows)
        validate_remote_guard(Connection([(project, digest)]), project, marker)
        for rows, candidate_project, candidate_marker in (
                ([], project, marker), ([(project, digest), (project, digest)], project, marker),
                ([('another-project', digest)], project, marker),
                ([(project, '0' * 64)], project, marker),
                ([(project, digest)], '', marker), ([(project, digest)], project, 'short')):
            with self.subTest(rows=len(rows), candidate_project=candidate_project), self.assertRaises(ValueError):
                validate_remote_guard(Connection(rows), candidate_project, candidate_marker)

    def test_refused_configuration_does_not_expose_secret(self):
        password = secrets.token_urlsafe(24)
        account_url = 'postgresql://synthetic_owner:' + password + '@ep-synthetic.eu-central-1.aws.neon.tech/lifeos_synthetic_accounts?sslmode=verify-full&channel_binding=require&sslrootcert=system'
        env = {'LIFEOS_ACCOUNT_DATABASE_URL': account_url, 'PGHOST': 'unexpected'}
        with self.assertRaises(RuntimeError) as error:
            build_postgres_boundary(env)
        self.assertNotIn(password, str(error.exception))

    def test_account_mode_refuses_legacy_postgres_or_beta_routes_before_storage_access(self):
        with tempfile.TemporaryDirectory() as directory:
            legacy = Path(directory) / 'legacy.sqlite3'
            password = secrets.token_urlsafe(24)
            env = {'PATH': os.defpath, 'LANG': 'C.UTF-8', 'PYTHONDONTWRITEBYTECODE': '1',
                   'LIFEOS_DB': str(legacy), 'LIFEOS_ACCOUNT_API_ENABLED': '1',
                   'LIFEOS_ACCOUNT_BACKEND': 'postgres', 'LIFEOS_ACCOUNT_SYNTHETIC_ONLY': '1', 'LIFEOS_BETA_ACCOUNT_ENABLED': '0',
                   'LIFEOS_DATABASE_URL': 'postgresql://synthetic_owner:' + password + '@localhost/legacy'}
            root = Path(__file__).resolve().parent
            result = subprocess.run([sys.executable, str(root / 'server.py')], env=env, cwd=root,
                                    capture_output=True, timeout=10)
            self.assertNotEqual(result.returncode, 0)
            self.assertNotIn(password.encode(), result.stdout + result.stderr)
            self.assertFalse(legacy.exists())
            env.pop('LIFEOS_DATABASE_URL')
            env.pop('LIFEOS_BETA_ACCOUNT_ENABLED')
            result = subprocess.run([sys.executable, str(root / 'server.py')], env=env, cwd=root,
                                    capture_output=True, timeout=10)
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse(legacy.exists())
            env['LIFEOS_BETA_ACCOUNT_ENABLED'] = '0'
            env.pop('LIFEOS_ACCOUNT_SYNTHETIC_ONLY')
            result = subprocess.run([sys.executable, str(root / 'server.py')], env=env, cwd=root,
                                    capture_output=True, timeout=10)
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse(legacy.exists())

    def test_local_bypass_is_only_for_explicit_fresh_disposable_database(self):
        database, user = 'lifeos_account_test_123456abcdef', 'synthetic_owner'
        local = url('localhost', database, '')
        with self.assertRaises(ValueError): validate_account_url(local, '', 'localhost', database, user)
        self.assertTrue(validate_account_url(local, '', 'localhost', database, user, allow_disposable_local=True)['local_disposable'])
        bad = url('localhost', 'personal_data', '')
        with self.assertRaises(ValueError):
            validate_account_url(bad, '', 'localhost', 'personal_data', user, allow_disposable_local=True)


if __name__ == '__main__': unittest.main()
