"""Offline tests only: no Render connection and no real credentials."""
import contextlib
import importlib.util
import io
import os
from pathlib import Path
import sys
import types
import unittest
from unittest import mock

SPEC = importlib.util.spec_from_file_location('staging_probe', Path(__file__).parent / 'scripts' / 'inspect_staging_readonly.py')
probe = importlib.util.module_from_spec(SPEC); SPEC.loader.exec_module(probe)


def fixture():
    return {'LIFEOS_STAGING_INSPECTION_ENABLED': 'read-only-metadata',
            'LIFEOS_STAGING_INSPECTION_HOST': probe.INSTANCE,
            'LIFEOS_STAGING_INSPECTION_URL': f'postgresql://{probe.USER}:fake-password@{probe.INSTANCE}/{probe.DATABASE}',
            'PORT': '8124'}


class FakeConnection:
    def __init__(self, rows): self.rows, self.queries, self.rolled_back = list(rows), [], False
    def __enter__(self): return self
    def __exit__(self, *args): return False
    def cursor(self): return self
    def execute(self, query): self.queries.append(query)
    def fetchone(self): return self.rows.pop(0)
    def rollback(self): self.rolled_back = True


class StagingInspectorTests(unittest.TestCase):
    def test_exact_identity_and_private_host_are_required(self):
        url, port = probe.checked_config(fixture()); self.assertEqual(port, 8124)
        transformations = [
            lambda s: s.replace(probe.INSTANCE, 'localhost'),
            lambda s: s.replace(probe.INSTANCE, probe.INSTANCE + '.evil.example'),
            lambda s: s.replace(probe.DATABASE, 'production'),
            lambda s: s.replace(probe.USER, 'another_user'),
            lambda s: s + '?options=-c%20transaction_read_only%3Doff',
            lambda s: s + '#fragment',
            lambda s: s.replace('postgresql://', 'https://'),
            lambda s: s.replace('fake-password', ''),
            lambda s: s + '\n',
        ]
        for change in transformations:
            env = fixture(); env['LIFEOS_STAGING_INSPECTION_URL'] = change(env['LIFEOS_STAGING_INSPECTION_URL'])
            with self.subTest(value=env['LIFEOS_STAGING_INSPECTION_URL']), self.assertRaises(probe.Refuse): probe.checked_config(env)
        for key, value in [('LIFEOS_STAGING_INSPECTION_ENABLED','0'),('LIFEOS_STAGING_INSPECTION_HOST','localhost'),('PORT','0')]:
            env = fixture(); env[key] = value
            with self.assertRaises(probe.Refuse): probe.checked_config(env)

    def test_queries_are_read_only_and_emit_no_rows(self):
        rows = [(probe.DATABASE, probe.USER, 'on'), (True,), (True,), (True,), (False,)]
        conn = FakeConnection(rows); calls = []
        def connect(url, **kwargs): calls.append(kwargs); return conn
        result = probe.inspect(fixture()['LIFEOS_STAGING_INSPECTION_URL'], connect)
        self.assertEqual(result, {'modern_state_table': True, 'modern_state_has_rows': True,
                                  'legacy_state_table': True, 'legacy_state_has_rows': False})
        self.assertTrue(conn.rolled_back)
        self.assertEqual(conn.queries[0], 'SET TRANSACTION READ ONLY')
        self.assertTrue(all(q.startswith('SELECT ') for q in conn.queries[1:]))
        self.assertIn('default_transaction_read_only=on', calls[0]['options'])
        self.assertTrue(all('payload' not in q for q in conn.queries))

    def test_identity_mismatch_fails_before_table_queries(self):
        conn = FakeConnection([('different_database', probe.USER, 'on')])
        with self.assertRaises(probe.Refuse): probe.inspect('fake', lambda *a, **k: conn)
        self.assertEqual(len(conn.queries), 2)

    def test_failure_logs_no_driver_error_or_credentials(self):
        env = fixture(); env['PGHOST'] = 'inherited'; captured = {}
        def fail(url, **kwargs):
            captured.update(dict(os.environ)); raise RuntimeError('secret in driver error: ' + url)
        fake = types.SimpleNamespace(connect=fail); stderr = io.StringIO()
        with mock.patch.dict(os.environ, env, clear=True), mock.patch.dict(sys.modules, {'psycopg': fake}), \
             contextlib.redirect_stderr(stderr):
            with self.assertRaises(SystemExit): probe.main()
        self.assertNotIn('PGHOST', captured)
        self.assertNotIn(env['LIFEOS_STAGING_INSPECTION_URL'], stderr.getvalue())
        self.assertNotIn('fake-password', stderr.getvalue())


if __name__ == '__main__': unittest.main()
