"""Offline safety tests for the opt-in Neon application verifier."""
import contextlib
import importlib.util
import io
import os
from pathlib import Path
import tempfile
import unittest
from unittest import mock

SPEC = importlib.util.spec_from_file_location('neon_app_verify', Path(__file__).parent / 'scripts' / 'verify_synthetic_neon_app.py')
verify = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(verify)


def fake_uri(database=verify.TEST_DB, host=verify.DIRECT):
    return 'postgresql://' + verify.ROLE + ':fake-only-password@' + host + '/' + database + '?sslmode=require&channel_binding=require'


class FakeCursor:
    def __init__(self, *, schemas=(), count=0, identity=None):
        self.schemas, self.count, self.identity = schemas, count, identity
        self.query = ''
    def __enter__(self): return self
    def __exit__(self, *args): return False
    def execute(self, query): self.query = query
    def fetchall(self): return [(x,) for x in self.schemas]
    def fetchone(self): return self.identity if 'current_database' in self.query else (self.count,)


class FakeConnection:
    def __init__(self, *, ssl=True, schemas=(), count=0, identity=None):
        self.pgconn = type('Pg', (), {'ssl_in_use': ssl})()
        self._cursor = FakeCursor(schemas=schemas, count=count, identity=identity)
        self.closed = False
        self.rolled_back = False
    def cursor(self): return self._cursor
    def close(self): self.closed = True
    def rollback(self): self.rolled_back = True


class SecureNeonGuardTests(unittest.TestCase):
    def test_explicit_project_and_secure_binding_required(self):
        base = {'LIFEOS_SYNTHETIC_VERIFY_ENABLED': '1', 'NEON_PROJECT_ID': verify.PROJECT, 'NEON_API_KEY': 'fake-key'}
        self.assertEqual(verify.approved_env(base), 'fake-key')
        for key, value in [('LIFEOS_SYNTHETIC_VERIFY_ENABLED', '0'), ('NEON_PROJECT_ID', 'other-project'), ('NEON_API_KEY', '')]:
            env = dict(base, **{key: value})
            with self.subTest(key=key), self.assertRaises(verify.Refuse): verify.approved_env(env)

    def test_only_exact_synthetic_database_and_verified_tls_are_accepted(self):
        uri = verify.validated_uri(fake_uri(), verify.TEST_DB, pooled=False)
        self.assertIn('sslmode=verify-full', uri)
        self.assertIn('channel_binding=require', uri)
        self.assertIn('sslrootcert=%2Fetc%2Fssl%2Fcerts%2Fca-certificates.crt', uri)
        changes = [lambda s: s.replace(verify.DIRECT, 'other.neon.tech'),
                   lambda s: s.replace(verify.DIRECT, verify.DIRECT + '.evil.example'),
                   lambda s: s.replace(verify.TEST_DB, 'production'),
                   lambda s: s.replace(verify.ROLE, 'other_user'),
                   lambda s: s.replace('sslmode=require', 'sslmode=disable'),
                   lambda s: s.replace('channel_binding=require', 'channel_binding=disable'),
                   lambda s: s + '&hostaddr=127.0.0.1',
                   lambda s: s + '&sslmode=verify-full',
                   lambda s: s + '#fragment',
                   lambda s: s + '\n']
        for change in changes:
            with self.subTest(change=change), self.assertRaises(verify.Refuse):
                verify.validated_uri(change(fake_uri()), verify.TEST_DB, pooled=False)
        with self.assertRaises(verify.Refuse): verify.validated_uri(fake_uri(), 'production', pooled=False)
        artifact_uri = verify.validated_uri(fake_uri(database=verify.ARTIFACT_DB), verify.ARTIFACT_DB, pooled=False)
        self.assertIn('/' + verify.ARTIFACT_DB + '?', artifact_uri)
        account_uri = verify.validated_uri(fake_uri(database=verify.ACCOUNT_DB), verify.ACCOUNT_DB, pooled=False)
        self.assertIn('/' + verify.ACCOUNT_DB + '?', account_uri)
        with self.assertRaises(verify.Refuse):
            verify.validated_uri(fake_uri(database=verify.TEST_DB), verify.ACCOUNT_DB, pooled=False)
        browser_uri = verify.validated_uri(fake_uri(database=verify.ACCOUNT_BROWSER_DB), verify.ACCOUNT_BROWSER_DB, pooled=False)
        self.assertIn('/' + verify.ACCOUNT_BROWSER_DB + '?', browser_uri)
        workspace_uri = verify.validated_uri(fake_uri(database=verify.ACCOUNT_WORKSPACE_BROWSER_DB), verify.ACCOUNT_WORKSPACE_BROWSER_DB, pooled=False)
        self.assertIn('/' + verify.ACCOUNT_WORKSPACE_BROWSER_DB + '?', workspace_uri)
        bound_uri = verify.validated_uri(fake_uri(database=verify.ACCOUNT_BOUND_BROWSER_DB), verify.ACCOUNT_BOUND_BROWSER_DB, pooled=False)
        self.assertIn('/' + verify.ACCOUNT_BOUND_BROWSER_DB + '?', bound_uri)
        recovery_uri = verify.validated_uri(fake_uri(database=verify.ACCOUNT_RECOVERY_BROWSER_DB), verify.ACCOUNT_RECOVERY_BROWSER_DB, pooled=False)
        self.assertIn('/' + verify.ACCOUNT_RECOVERY_BROWSER_DB + '?', recovery_uri)
        codes_uri = verify.validated_uri(fake_uri(database=verify.ACCOUNT_CODES_BROWSER_DB), verify.ACCOUNT_CODES_BROWSER_DB, pooled=False)
        self.assertIn('/' + verify.ACCOUNT_CODES_BROWSER_DB + '?', codes_uri)
        with self.assertRaises(verify.Refuse):
            verify.validated_uri(fake_uri(database=verify.ACCOUNT_RECOVERY_BROWSER_DB), verify.ACCOUNT_CODES_BROWSER_DB, pooled=False)
        app_browser_uri = verify.validated_uri(fake_uri(database=verify.APP_BROWSER_DB), verify.APP_BROWSER_DB, pooled=False)
        self.assertIn('/' + verify.APP_BROWSER_DB + '?', app_browser_uri)
        v1_uri = verify.validated_uri(fake_uri(database=verify.APP_V1_BROWSER_DB), verify.APP_V1_BROWSER_DB, pooled=False)
        self.assertIn('/' + verify.APP_V1_BROWSER_DB + '?', v1_uri)
        final_uri = verify.validated_uri(fake_uri(database=verify.APP_FINAL_BROWSER_DB), verify.APP_FINAL_BROWSER_DB, pooled=False)
        self.assertIn('/' + verify.APP_FINAL_BROWSER_DB + '?', final_uri)
        with self.assertRaises(verify.Refuse): verify.validated_uri(fake_uri(database=verify.APP_V1_BROWSER_DB), verify.APP_FINAL_BROWSER_DB, pooled=False)
        with self.assertRaises(verify.Refuse): verify.validated_uri(fake_uri(database=verify.APP_BROWSER_DB), verify.APP_V1_BROWSER_DB, pooled=False)
        with self.assertRaises(verify.Refuse):
            verify.validated_uri(fake_uri(database=verify.ACCOUNT_WORKSPACE_BROWSER_DB), verify.ACCOUNT_BOUND_BROWSER_DB, pooled=False)
        with self.assertRaises(verify.Refuse):
            verify.validated_uri(fake_uri(database=verify.ACCOUNT_BROWSER_DB), verify.ACCOUNT_WORKSPACE_BROWSER_DB, pooled=False)

    def test_browser_database_selection_is_fixed_and_mutually_exclusive(self):
        fixture_spec = importlib.util.spec_from_file_location('synthetic_browser_fixture', Path(__file__).parent / 'tests' / 'account_neon_browser_fixture.py')
        fixture = importlib.util.module_from_spec(fixture_spec); fixture_spec.loader.exec_module(fixture)
        self.assertEqual(fixture.selected_database({}), verify.ACCOUNT_BROWSER_DB)
        self.assertEqual(fixture.selected_database({'LIFEOS_ACCOUNT_WORKSPACE_UI_NEON': '1'}), verify.ACCOUNT_WORKSPACE_BROWSER_DB)
        self.assertEqual(fixture.selected_database({'LIFEOS_ACCOUNT_BOUND_UI_NEON': '1'}), verify.ACCOUNT_BOUND_BROWSER_DB)
        self.assertEqual(fixture.selected_database({'LIFEOS_ACCOUNT_RECOVERY_UI_NEON': '1'}), verify.ACCOUNT_RECOVERY_BROWSER_DB)
        self.assertEqual(fixture.selected_database({'LIFEOS_ACCOUNT_CODES_UI_NEON': '1'}), verify.ACCOUNT_CODES_BROWSER_DB)
        with self.assertRaises(fixture.guard.Refuse): fixture.selected_database({'LIFEOS_ACCOUNT_CODES_UI_NEON': '1', 'LIFEOS_ACCOUNT_RECOVERY_UI_NEON': '1'})
        with self.assertRaises(fixture.guard.Refuse): fixture.selected_database({'LIFEOS_ACCOUNT_CODES_UI_NEON': 'invalid'})
        for env in ({'LIFEOS_ACCOUNT_BOUND_UI_NEON': 'other'}, {'LIFEOS_ACCOUNT_BOUND_UI_NEON': '1', 'LIFEOS_ACCOUNT_WORKSPACE_UI_NEON': '1'}, {'LIFEOS_ACCOUNT_BOUND_UI_NEON': '1', 'LIFEOS_ACCOUNT_RECOVERY_UI_NEON': '1'}):
            with self.assertRaises(fixture.guard.Refuse): fixture.selected_database(env)

    def test_full_app_database_selection_is_fixed(self):
        fixture_spec = importlib.util.spec_from_file_location('synthetic_full_fixture', Path(__file__).parent / 'tests' / 'synthetic_neon_full_browser_fixture.py')
        fixture = importlib.util.module_from_spec(fixture_spec); fixture_spec.loader.exec_module(fixture)
        self.assertEqual(fixture.selected_database({}), verify.APP_BROWSER_DB)
        self.assertEqual(fixture.selected_database({'LIFEOS_FULL_APP_REVISION_NEON': '1'}), verify.APP_V1_BROWSER_DB)
        self.assertEqual(fixture.selected_database({'LIFEOS_FULL_APP_REVISION_NEON': '2'}), verify.APP_FINAL_BROWSER_DB)
        with self.assertRaises(fixture.guard.Refuse): fixture.selected_database({'LIFEOS_FULL_APP_REVISION_NEON': 'invalid'})

    def test_app_launcher_refuses_unapproved_database_before_spawn(self):
        with mock.patch.object(verify.subprocess, 'Popen') as spawn:
            with self.assertRaises(verify.Refuse):
                verify.launch(1234, 'fake', 'fake', 'fake', 'fake', 'fake', database='production')
            spawn.assert_not_called()

    def test_full_browser_fixture_refuses_without_opt_in_before_reading_secrets(self):
        fixture_spec = importlib.util.spec_from_file_location('synthetic_full_browser_fixture', Path(__file__).parent / 'tests' / 'synthetic_neon_full_browser_fixture.py')
        fixture = importlib.util.module_from_spec(fixture_spec); fixture_spec.loader.exec_module(fixture)
        with mock.patch.dict(os.environ, {}, clear=True), mock.patch.object(fixture.guard, 'fetch_uri') as fetch:
            with self.assertRaises(fixture.guard.Refuse): fixture.main()
            fetch.assert_not_called()

    def test_connection_requires_client_tls_and_expected_identity(self):
        for conn in (FakeConnection(ssl=False), FakeConnection(identity=('other', verify.ROLE))):
            fake = type('Driver', (), {'connect': lambda *args, **kwargs: conn})()
            with self.assertRaises(verify.Refuse): verify.verified_connection(fake, 'fake', verify.TEST_DB)
            self.assertTrue(conn.closed)
        conn = FakeConnection(identity=(verify.TEST_DB, verify.ROLE))
        fake = type('Driver', (), {'connect': lambda *args, **kwargs: conn})()
        self.assertIs(verify.verified_connection(fake, 'fake', verify.TEST_DB), conn)

    def test_nonempty_targets_refused_before_any_mutation(self):
        for conn in (FakeConnection(schemas=('existing',)), FakeConnection(count=1)):
            with self.assertRaises(verify.Refuse): verify.assert_empty(conn)
        conn = FakeConnection()
        verify.assert_empty(conn)
        self.assertTrue(conn.rolled_back)

    def test_password_file_is_private_and_environment_contains_no_password(self):
        uri = verify.validated_uri(fake_uri(), verify.TEST_DB, pooled=False)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'pgpass'
            env = verify.pg_environment(uri, path)
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            self.assertIn('fake-only-password', path.read_text())
            self.assertNotIn('PGPASSWORD', env)
            self.assertNotIn('NEON_API_KEY', env)
            self.assertEqual(env['PGSSLMODE'], 'verify-full')
            self.assertEqual(env['PGCHANNELBINDING'], 'require')

    def test_driver_failures_do_not_log_credentials(self):
        stderr = io.StringIO()
        with mock.patch.object(verify, 'approved_env', side_effect=RuntimeError('fake-secret-value')), contextlib.redirect_stderr(stderr):
            self.assertEqual(verify.main(), 1)
        self.assertNotIn('fake-secret-value', stderr.getvalue())

    def test_safe_diagnostic_does_not_log_untrusted_exception_text(self):
        for exc in (RuntimeError('password authentication failed: fake-secret-value'),
                    verify.Refuse('fake-secret-value')):
            stderr = io.StringIO()
            with contextlib.redirect_stderr(stderr):
                verify.print_safe_diagnostic(exc)
            self.assertNotIn('fake-secret-value', stderr.getvalue())
        stderr = io.StringIO()
        with contextlib.redirect_stderr(stderr):
            verify.print_safe_diagnostic(verify.Refuse('connected identity did not match'))
        self.assertIn('connected identity did not match', stderr.getvalue())

    def test_cross_origin_redirects_are_not_followed(self):
        self.assertIsNone(verify.NoRedirect().redirect_request(None, None, None, None, None, 'https://other.invalid'))


if __name__ == '__main__': unittest.main()
