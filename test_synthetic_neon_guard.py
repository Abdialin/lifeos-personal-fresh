"""Pure local safety tests: fake credentials, fake connections, no provider."""
import contextlib
import hashlib
import importlib.util
import io
import os
from pathlib import Path
import sys
import types
import unittest
from unittest import mock

SPEC = importlib.util.spec_from_file_location('synthetic_neon_guard', Path(__file__).parent / 'scripts' / 'run_synthetic_neon_preview.py')
guard = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(guard)


def fixture():
    host = 'ep-synthetic.us-east-1.aws.neon.tech'
    user, database = 'synthetic_owner', 'lifeos_synthetic_checks'
    password = 'fake-db-password-only-for-test'
    url = f'postgresql://{user}:{password}@{host}/{database}?sslmode=verify-full&channel_binding=require&sslrootcert=system'
    return {'LIFEOS_SYNTHETIC_NEON_ENABLED': '1', 'LIFEOS_SYNTHETIC_NEON_EXPECTED_HOST': host,
            'LIFEOS_SYNTHETIC_NEON_EXPECTED_DATABASE': database,
            'LIFEOS_SYNTHETIC_NEON_EXPECTED_USER': user,
            'LIFEOS_SYNTHETIC_NEON_EXPECTED_PROJECT': 'synthetic-check-123',
            'LIFEOS_SYNTHETIC_NEON_MARKER': 'x' * 40, 'LIFEOS_SYNTHETIC_NEON_URL': url,
            'LIFEOS_DEMO_USERNAME': 'synthetic-user', 'LIFEOS_DEMO_PASSWORD': 'p' * 32,
            'LIFEOS_DEMO_TOKEN': 't' * 32, 'PORT': '8123'}


class FakeConnection:
    def __init__(self, rows):
        self.rows, self.statements, self.rolled_back = rows, [], False
    def __enter__(self): return self
    def __exit__(self, *args): return False
    def cursor(self): return self
    def execute(self, query): self.statements.append(query)
    def fetchall(self): return self.rows
    def rollback(self): self.rolled_back = True


def good_row(cfg):
    return (cfg['project'], hashlib.sha256(cfg['marker'].encode()).hexdigest(), cfg['database'], cfg['user'])


class GuardTests(unittest.TestCase):
    def test_explicit_config_and_tls(self):
        cfg = guard.config(fixture())
        self.assertEqual(cfg['database'], 'lifeos_synthetic_checks')
        self.assertEqual(cfg['project'], 'synthetic-check-123')

    def test_explicit_operating_system_ca_bundle_is_allowed(self):
        env = fixture()
        env['LIFEOS_SYNTHETIC_NEON_URL'] = env['LIFEOS_SYNTHETIC_NEON_URL'].replace(
            'sslrootcert=system', 'sslrootcert=%2Fetc%2Fssl%2Fcerts%2Fca-certificates.crt')
        self.assertEqual(guard.config(env)['url'], env['LIFEOS_SYNTHETIC_NEON_URL'])

    def test_refuses_unsafe_or_ambiguous_connections(self):
        cases = [
            ('LIFEOS_SYNTHETIC_NEON_ENABLED', '0'),
            ('LIFEOS_SYNTHETIC_NEON_EXPECTED_HOST', 'ep-synthetic.us-east-1.aws.neon.tech.evil.example'),
            ('LIFEOS_SYNTHETIC_NEON_EXPECTED_HOST', 'host.render.com'),
            ('LIFEOS_SYNTHETIC_NEON_EXPECTED_DATABASE', 'production'),
            ('LIFEOS_SYNTHETIC_NEON_EXPECTED_USER', ''),
            ('LIFEOS_SYNTHETIC_NEON_EXPECTED_PROJECT', ''),
            ('LIFEOS_SYNTHETIC_NEON_MARKER', 'short'),
            ('LIFEOS_DEMO_PASSWORD', 'short'),
            ('PORT', '8000\n'),
        ]
        for key, value in cases:
            with self.subTest(key=key, value=value):
                env = fixture(); env[key] = value
                with self.assertRaises(guard.Refuse): guard.config(env)
        transformations = [
            lambda s: s.replace('postgresql://', 'https://'),
            lambda s: s.replace('.neon.tech/', '.neon.tech.evil.example/'),
            lambda s: s.replace('us-east-1.aws.neon.tech', 'other.aws.neon.tech'),
            lambda s: s.replace('/lifeos_synthetic_checks?', '/production?'),
            lambda s: s.replace('synthetic_owner:', 'other:'),
            lambda s: s.replace('fake-db-password-only-for-test', ''),
            lambda s: s.replace('sslmode=verify-full', 'sslmode=require'),
            lambda s: s.replace('channel_binding=require', 'channel_binding=disable'),
            lambda s: s.replace('sslrootcert=system', 'sslrootcert=/tmp/ca'),
            lambda s: s + '&sslmode=verify-full',
            lambda s: s + '&hostaddr=127.0.0.1',
            lambda s: s + '#fragment',
            lambda s: s.replace('.neon.tech/', '.neon.tech:5433/'),
            lambda s: s.replace('fake-db-password', '%xx'),
            lambda s: s + '\n',
        ]
        for change in transformations:
            env = fixture(); env['LIFEOS_SYNTHETIC_NEON_URL'] = change(env['LIFEOS_SYNTHETIC_NEON_URL'])
            with self.subTest(url=env['LIFEOS_SYNTHETIC_NEON_URL']):
                with self.assertRaises(guard.Refuse): guard.config(env)
        for key in ('LIFEOS_DATABASE_URL', 'DATABASE_URL'):
            env = fixture(); env[key] = env['LIFEOS_SYNTHETIC_NEON_URL']
            with self.assertRaises(guard.Refuse): guard.config(env)
        env = fixture(); env['LIFEOS_PASSWORD'] = env['LIFEOS_DEMO_PASSWORD']
        with self.assertRaises(guard.Refuse): guard.config(env)

    def test_environment_is_whitelisted(self):
        env = fixture(); env.update({'PGHOST': 'inherited', 'PGOPTIONS': 'inherited',
                                    'GOOGLE_CLIENT_SECRET': 'inherited', 'LIFEOS_ACCOUNT_API_ENABLED': '1',
                                    'LIFEOS_DB': '/do/not/touch'})
        cfg = guard.config(env); actual = guard.demo_environment(cfg, '/synthetic-dir')
        self.assertEqual(actual['LIFEOS_ACCOUNT_API_ENABLED'], '0')
        self.assertEqual(actual['LIFEOS_BETA_ACCOUNT_ENABLED'], '0')
        self.assertEqual(actual['LIFEOS_DB'], '/synthetic-dir/unused-synthetic.sqlite3')
        self.assertEqual(actual['LIFEOS_DATABASE_URL'], cfg['url'])
        for key in ('PGHOST', 'PGOPTIONS', 'GOOGLE_CLIENT_SECRET', 'LIFEOS_SYNTHETIC_NEON_MARKER'):
            self.assertNotIn(key, actual)

    def test_marker_read_only_and_exact_identity(self):
        cfg = guard.config(fixture()); row = good_row(cfg); conn = FakeConnection([row])
        guard.check_marker(cfg, lambda *args, **kwargs: conn)
        self.assertTrue(conn.rolled_back)
        self.assertEqual(len(conn.statements), 2)
        self.assertEqual(conn.statements[0], 'SET TRANSACTION READ ONLY')
        self.assertTrue(conn.statements[1].startswith('SELECT '))
        for rows in ([], [row, row], [('wrong-project', *row[1:])], [(row[0], '0' * 64, *row[2:])],
                     [(*row[:2], 'wrong_database', row[3])], [(*row[:3], 'wrong_user')],
                     [(row[0], None, *row[2:])]):
            with self.subTest(rows=rows), self.assertRaises(guard.Refuse):
                guard.check_marker(cfg, lambda *args, **kwargs: FakeConnection(rows))

    def test_invalid_config_never_connects_or_executes(self):
        fake = types.SimpleNamespace(connect=mock.Mock())
        env = fixture(); env['LIFEOS_SYNTHETIC_NEON_ENABLED'] = '0'
        with mock.patch.dict(os.environ, env, clear=True), mock.patch.dict(sys.modules, {'psycopg': fake}), \
             mock.patch.object(os, 'execve') as execute, contextlib.redirect_stderr(io.StringIO()):
            with self.assertRaises(SystemExit): guard.main()
        fake.connect.assert_not_called(); execute.assert_not_called()

    def test_failure_does_not_log_credentials_or_inherit_pg_environment(self):
        env = fixture(); env.update({'PGHOST': 'must-not-reach-driver', 'PGOPTIONS': 'must-not-reach-driver'})
        captured = {}
        def fail(url, **kwargs):
            captured.update(dict(os.environ))
            raise RuntimeError('driver error containing ' + url + env['LIFEOS_DEMO_PASSWORD'])
        fake = types.SimpleNamespace(connect=fail); stderr = io.StringIO()
        with mock.patch.dict(os.environ, env, clear=True), mock.patch.dict(sys.modules, {'psycopg': fake}), \
             mock.patch.object(os, 'execve') as execute, contextlib.redirect_stderr(stderr):
            with self.assertRaises(SystemExit): guard.main()
        execute.assert_not_called()
        self.assertNotIn('PGHOST', captured); self.assertNotIn('PGOPTIONS', captured)
        for secret in (env['LIFEOS_SYNTHETIC_NEON_URL'], env['LIFEOS_DEMO_PASSWORD'], env['LIFEOS_SYNTHETIC_NEON_MARKER']):
            self.assertNotIn(secret, stderr.getvalue())

    def test_only_verified_marker_reaches_exec(self):
        env = fixture(); cfg = guard.config(env); conn = FakeConnection([good_row(cfg)])
        class Executed(BaseException): pass
        fake = types.SimpleNamespace(connect=lambda *a, **k: conn)
        with mock.patch.dict(os.environ, env, clear=True), mock.patch.dict(sys.modules, {'psycopg': fake}), \
             mock.patch.object(os, 'chdir'), mock.patch.object(os, 'execve', side_effect=Executed) as execute:
            with self.assertRaises(Executed): guard.main()
        self.assertEqual(execute.call_count, 1)
        child = execute.call_args.args[2]
        self.assertEqual(child['LIFEOS_DATABASE_URL'], cfg['url'])
        self.assertNotIn('LIFEOS_SYNTHETIC_NEON_MARKER', child)
        self.assertEqual(child['LIFEOS_ACCOUNT_API_ENABLED'], '0')


if __name__ == '__main__':
    unittest.main()
