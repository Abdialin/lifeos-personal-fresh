"""Offline safety tests for the narrowly scoped synthetic backup proof."""
import contextlib
import copy
from datetime import datetime, timezone
import io
import os
import secrets
from pathlib import Path
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, str(Path(__file__).parent / 'scripts'))
import synthetic_neon_external_backup as backup


def fixture():
    stamp = '2026-12-05T02:31:00+00:00'
    state = copy.deepcopy(backup.BASE_STATE)
    state['winner'] = 'synthetic-a'
    return {'format': backup.FORMAT,
            'state': {'id': 1, 'revision': 2, 'payload': state, 'updated_at': stamp},
            'preferences': {'id': 1, 'revision': 1, 'payload': copy.deepcopy(backup.PREFERENCES), 'updated_at': stamp},
            'audit': {'sequence': 1, 'id': 'synthetic-audit-1', 'entry': copy.deepcopy(backup.AUDIT), 'created_at': stamp}}


class FakeCursor:
    def __init__(self):
        data = fixture()
        stamp = datetime(2026, 12, 5, 2, 31, tzinfo=timezone.utc)
        self.results = [backup.RELATIONS, backup.COLUMNS,
                        [(1, 2, data['state']['payload'], stamp)],
                        [(1, 1, data['preferences']['payload'], stamp)],
                        [(1, 'synthetic-audit-1', data['audit']['entry'], stamp)],
                        (1, True)]
        self.commands = []
    def __enter__(self): return self
    def __exit__(self, *args): return False
    def execute(self, query): self.commands.append(query)
    def fetchall(self): return self.results.pop(0)
    def fetchone(self): return self.results.pop(0)


class FakeConnection:
    def __init__(self): self.cur, self.rollbacks = FakeCursor(), 0
    def rollback(self): self.rollbacks += 1
    def cursor(self): return self.cur


class SyntheticBackupTests(unittest.TestCase):
    def test_extract_is_read_only_and_returns_only_known_synthetic_rows(self):
        conn = FakeConnection()
        self.assertEqual(backup.extract(conn), fixture())
        self.assertEqual(conn.rollbacks, 2)
        self.assertTrue(conn.cur.commands[0].endswith('READ ONLY'))
        self.assertTrue(all(sql.startswith(('SELECT ', 'SET TRANSACTION ')) for sql in conn.cur.commands))

    def test_rejects_non_synthetic_or_extra_data(self):
        mutations = [lambda d: d['state']['payload']['sessions'].append({'id': 'other', 'name': 'private'}),
                     lambda d: d['state']['payload'].update({'notes': 'private'}),
                     lambda d: d['state']['payload'].update({'version': True}),
                     lambda d: d['preferences']['payload']['durations']['study'].update({'minutes': 30.0}),
                     lambda d: d['audit'].update({'id': 'other'}),
                     lambda d: d['state'].update({'id': True}),
                     lambda d: d['state'].update({'updated_at': 'invalid'}),
                     lambda d: d.update({'extra': 'private'})]
        for mutate in mutations:
            data = fixture(); mutate(data)
            with self.subTest(mutation=mutate), self.assertRaises(backup.guard.Refuse): backup.validate(data)

    def test_file_round_trip_is_private_and_detects_tampering(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / backup.FILENAME
            digest = backup.write_artifact(fixture(), path)
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            self.assertEqual(backup.read_artifact(path, digest), fixture())
            with self.assertRaises(FileExistsError): backup.write_artifact(fixture(), path)
            path.write_bytes(b'changed')
            with self.assertRaises(backup.guard.Refuse): backup.read_artifact(path, digest)
            link = Path(directory) / 'link'; link.symlink_to(path)
            with self.assertRaises(backup.guard.Refuse): backup.read_artifact(link, digest)

    def test_guard_does_not_log_untrusted_secrets(self):
        stderr = io.StringIO()
        with mock.patch.object(sys, 'argv', ['test', 'export']), mock.patch.object(backup.guard, 'approved_env', side_effect=RuntimeError('fake-secret-value')), contextlib.redirect_stderr(stderr):
            self.assertEqual(backup.main(), 1)
        self.assertNotIn('fake-secret-value', stderr.getvalue())


@unittest.skipUnless(os.environ.get('LIFEOS_TEST_DISPOSABLE_POSTGRES') == '1',
                     'Explicit disposable PostgreSQL opt-in required')
class DisposablePostgresRoundTrip(unittest.TestCase):
    def test_application_schema_export_and_restore_with_real_postgres(self):
        import psycopg
        from psycopg import sql
        from psycopg.types.json import Jsonb
        admin = 'postgresql://lifeos_test:disposable_test_only@localhost:5432/lifeos_test'
        self.assertEqual(os.environ.get('LIFEOS_DATABASE_URL'), admin)
        suffix = secrets.token_hex(5)
        source_name, target_name = 'lifeos_backup_source_' + suffix, 'lifeos_backup_target_' + suffix
        base = 'postgresql://lifeos_test:disposable_test_only@localhost:5432/'
        source_uri, target_uri = base + source_name, base + target_name
        with psycopg.connect(admin, autocommit=True) as conn:
            with conn.cursor() as cur:
                cur.execute('SELECT current_database(),current_user')
                self.assertEqual(cur.fetchone(), ('lifeos_test', 'lifeos_test'))
                for name in (source_name, target_name):
                    cur.execute(sql.SQL('CREATE DATABASE {}').format(sql.Identifier(name)))
        previous_server = sys.modules.pop('server', None)
        try:
            with mock.patch.dict(os.environ, {'LIFEOS_DATABASE_URL': source_uri}):
                import server
                self.assertEqual(server.DATABASE_URL, source_uri)
                server.initialize_postgres_schema()
            data = fixture()
            with psycopg.connect(source_uri) as conn:
                with conn.cursor() as cur:
                    state, prefs, audit = data['state'], data['preferences'], data['audit']
                    cur.execute('INSERT INTO lifeos.state(id,revision,payload,updated_at) VALUES (%s,%s,%s,%s)',
                                (1, 2, Jsonb(state['payload']), datetime.fromisoformat(state['updated_at'])))
                    cur.execute('INSERT INTO lifeos.personal_preferences(id,revision,payload,updated_at) VALUES (%s,%s,%s,%s)',
                                (1, 1, Jsonb(prefs['payload']), datetime.fromisoformat(prefs['updated_at'])))
                    cur.execute('INSERT INTO lifeos.calendar_audit(id,entry,created_at) VALUES (%s,%s,%s)',
                                (audit['id'], Jsonb(audit['entry']), datetime.fromisoformat(audit['created_at'])))
            # This narrow fixture export must refuse to omit populated session
            # revocations. All rows here belong to the disposable test DB.
            with psycopg.connect(source_uri) as conn:
                conn.execute('INSERT INTO lifeos.browser_session_revocations(session_hash,expires_at) VALUES (%s,%s)', ('a' * 64, 1900000000))
            with psycopg.connect(source_uri) as conn:
                with self.assertRaises(backup.guard.Refuse):
                    backup.extract(conn)
            with psycopg.connect(source_uri) as conn:
                conn.execute('DELETE FROM lifeos.browser_session_revocations WHERE session_hash=%s', ('a' * 64,))
            with psycopg.connect(source_uri) as conn:
                extracted = backup.extract(conn)
            self.assertEqual(extracted, data)
            with tempfile.TemporaryDirectory() as directory:
                path = Path(directory) / backup.FILENAME
                digest = backup.write_artifact(extracted, path)
                recovered = backup.read_artifact(path, digest)
            sys.modules.pop('server', None)
            def local_connection(driver, uri, database):
                self.assertEqual((uri, database), (target_uri, backup.guard.ARTIFACT_DB))
                return driver.connect(uri)
            with mock.patch.object(backup.guard, 'verified_connection', side_effect=local_connection):
                backup.restore(psycopg, target_uri, recovered)
            with psycopg.connect(target_uri) as conn:
                self.assertEqual(backup.extract(conn), data)
        finally:
            sys.modules.pop('server', None)
            if previous_server is not None:
                sys.modules['server'] = previous_server


if __name__ == '__main__': unittest.main()
