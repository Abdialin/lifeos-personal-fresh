"""Synthetic account safety checks against disposable PostgreSQL only."""
from datetime import datetime, timedelta, timezone
import os
import json
import secrets
import threading
import time
import unittest
from urllib.parse import urlsplit, urlunsplit

import personal_account_postgres_v1 as account

NOW = datetime(2026, 12, 5, 0, 0, tzinfo=timezone.utc)


def synthetic_long_history(days=5 * 365):
    # Synthetic sizing fixture; no real records or provider resources.
    start = 1_577_836_800_000
    workspace = {'version': 1, 'sessions': [], 'schedule': [], 'workouts': [],
                 'meals': [], 'habitChecks': [], 'goals': [], 'routines': []}
    for day in range(days):
        base = start + day * 86_400_000
        for number in range(8):
            at = base + number * 3_600_000
            workspace['sessions'].append({'id': f'synthetic-{day}-{number}', 'name': 'Synthetic activity',
                'status': 'finished', 'startAt': at, 'endAt': at + 1_800_000,
                'segments': [{'start': at, 'end': at + 1_800_000}], 'precision': 'measured'})
        for number in range(2):
            workspace['schedule'].append({'id': f'synthetic-plan-{day}-{number}', 'name': 'Synthetic plan',
                'startAt': base + number * 3_600_000, 'endAt': base + number * 3_600_000 + 1_800_000})
            workspace['meals'].append({'id': f'synthetic-meal-{day}-{number}', 'name': 'Synthetic meal'})
        if day % 3 == 0: workspace['workouts'].append({'id': f'synthetic-workout-{day}', 'name': 'Synthetic workout'})
        workspace['habitChecks'].append({'id': f'synthetic-check-{day}', 'done': True})
    workspace['goals'] = [{'id': f'synthetic-goal-{i}', 'name': 'Synthetic goal'} for i in range(20)]
    workspace['routines'] = [{'id': f'synthetic-routine-{i}', 'name': 'Synthetic routine'} for i in range(20)]
    return workspace


class PureAccountValidation(unittest.TestCase):
    def test_workspace_validation_preserves_unknown_fields_and_stable_fingerprint(self):
        left = {'version': 1, 'sessions': [], 'unknown': {'z': 1, 'a': 2}}
        right = {'unknown': {'a': 2, 'z': 1}, 'sessions': [], 'version': 1}
        self.assertEqual(account._canonical(left), account._canonical(right))
        with self.assertRaises(ValueError):
            account._canonical({'version': True, 'sessions': []})

    def test_five_year_history_fits_only_the_isolated_postgres_limit(self):
        from personal_account_workspace_v115 import _validate
        fixture = synthetic_long_history()
        size = len(json.dumps(fixture, ensure_ascii=False, separators=(',', ':')).encode('utf-8'))
        self.assertGreater(size, 2_000_000)
        self.assertLess(size, account.MAX_WORKSPACE_BYTES)
        self.assertEqual(len(json.loads(account._canonical(fixture))['sessions']), 14_600)
        with self.assertRaises(ValueError): _validate(fixture)  # Existing SQLite limit is unchanged.

    def test_profile_and_token_validation(self):
        self.assertEqual(account._display_name('  Sample User  '), 'Sample User')
        for name in ('', 'x\nother', 'x' * 81):
            with self.subTest(name=name), self.assertRaises(ValueError):
                account._display_name(name)
        for token in ('short', 'x' * 201, 'é' * 20):
            with self.subTest(length=len(token)), self.assertRaises(PermissionError):
                account._digest(token)


@unittest.skipUnless(os.environ.get('LIFEOS_TEST_DISPOSABLE_POSTGRES') == '1',
                     'Explicit disposable PostgreSQL opt-in required')
class AccountPostgresIntegration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import psycopg
        from psycopg import sql
        admin_url = os.environ.get('LIFEOS_DATABASE_URL', '')
        parsed = urlsplit(admin_url)
        if (parsed.scheme != 'postgresql' or parsed.hostname not in ('localhost', '127.0.0.1')
                or parsed.port != 5432 or parsed.path != '/lifeos_test'
                or parsed.username != 'lifeos_test' or not parsed.password or parsed.query or parsed.fragment):
            raise RuntimeError('Only the disposable local PostgreSQL test service is allowed')
        name = 'lifeos_account_test_' + secrets.token_hex(6)
        with psycopg.connect(admin_url, autocommit=True) as db:
            if db.execute('SELECT current_database(),current_user').fetchone() != ('lifeos_test', 'lifeos_test'):
                raise RuntimeError('Disposable PostgreSQL identity mismatch')
            db.execute(sql.SQL('CREATE DATABASE {}').format(sql.Identifier(name)))
        cls.url = urlunsplit((parsed.scheme, parsed.netloc, '/' + name, '', ''))
        cls.psycopg = psycopg
        cls.store = account.AccountStore(lambda: psycopg.connect(cls.url, connect_timeout=5))
        with psycopg.connect(cls.url) as db:
            db.execute('CREATE SCHEMA lifeos')
            db.execute('CREATE TABLE lifeos.state (payload text NOT NULL)')
            db.execute('INSERT INTO lifeos.state(payload) VALUES (%s)', ('synthetic legacy sentinel',))
        cls.store.initialize()
        cls.store.initialize()
        if not cls.store.verify_schema(): raise RuntimeError('Account schema verification failed')

    def setUp(self):
        suffix = secrets.token_hex(4)
        self.alice, self.bob = 'alice_' + suffix, 'bob_' + suffix
        self.alice_pass = 'synthetic-password-alice'
        self.bob_pass = 'synthetic-password-bob'
        self.store.register(self.alice, self.alice_pass, 'Synthetic Alice')
        self.store.register(self.bob, self.bob_pass, 'Synthetic Bob')
        self.alice_token = self.store.login(self.alice, self.alice_pass, NOW)
        self.bob_token = self.store.login(self.bob, self.bob_pass, NOW)

    def legacy_unchanged(self):
        with self.psycopg.connect(self.url) as db:
            self.assertEqual(db.execute('SELECT payload FROM lifeos.state').fetchall(), [('synthetic legacy sentinel',)])

    def test_unknown_existing_schema_is_preserved_and_refused(self):
        from psycopg import sql
        admin = os.environ['LIFEOS_DATABASE_URL']
        parsed = urlsplit(admin)
        name = 'lifeos_account_unknown_' + secrets.token_hex(6)
        with self.psycopg.connect(admin, autocommit=True) as db:
            db.execute(sql.SQL('CREATE DATABASE {}').format(sql.Identifier(name)))
        url = urlunsplit((parsed.scheme, parsed.netloc, '/' + name, '', ''))
        with self.psycopg.connect(url) as db:
            db.execute('CREATE SCHEMA lifeos_accounts_v1')
            db.execute('CREATE TABLE lifeos_accounts_v1.sentinel (value text)')
            db.execute('INSERT INTO lifeos_accounts_v1.sentinel(value) VALUES (%s)', ('untouched',))
        isolated = account.AccountStore(lambda: self.psycopg.connect(url))
        with self.assertRaises(self.psycopg.errors.UndefinedTable): isolated.verify_schema()
        with self.assertRaises(RuntimeError): isolated.initialize()
        with self.psycopg.connect(url) as db:
            self.assertEqual(db.execute('SELECT value FROM lifeos_accounts_v1.sentinel').fetchall(), [('untouched',)])
            self.assertIsNone(db.execute("SELECT to_regclass('lifeos_accounts_v1.users')").fetchone()[0])

    def test_profiles_are_scoped_and_reject_stale_edits(self):
        alice_profile = self.store.profile(self.alice_token, NOW)
        bob_profile = self.store.profile(self.bob_token, NOW)
        self.assertEqual(alice_profile['displayName'], 'Synthetic Alice')
        self.assertRegex(alice_profile['accountId'], r'^[a-f0-9]{32}$')
        self.assertNotEqual(alice_profile['accountId'], bob_profile['accountId'])
        self.assertEqual(self.store.read_workspace(self.alice_token, NOW, expected_account_id=alice_profile['accountId'])['revision'], 0)
        for wrong in (None, '', bob_profile['accountId']):
            with self.assertRaises(PermissionError): self.store.read_workspace(self.alice_token, NOW, expected_account_id=wrong)
            with self.assertRaises(PermissionError): self.store.save_workspace(self.alice_token, 0, {'version': 1}, 'synthetic-owner-reject-01', NOW, expected_account_id=wrong)
        self.assertEqual(self.store.read_workspace(self.alice_token, NOW)['revision'], 0)
        self.assertTrue(self.store.update_profile(self.alice_token, 1, 'New Alice', NOW)['ok'])
        self.assertFalse(self.store.update_profile(self.alice_token, 1, 'Stale Alice', NOW)['ok'])
        self.assertEqual(self.store.profile(self.alice_token, NOW)['displayName'], 'New Alice')
        self.assertEqual(self.store.profile(self.alice_token, NOW)['accountId'], alice_profile['accountId'])
        self.assertEqual(self.store.profile(self.bob_token, NOW)['displayName'], 'Synthetic Bob')
        self.legacy_unchanged()

    def test_isolation_replay_and_stale_writes(self):
        first = {'version': 1, 'sessions': [{'id': 'synthetic-a'}], 'custom': {'kept': True}}
        operation = 'synthetic-operation-00001'
        saved = self.store.save_workspace(self.alice_token, 0, first, operation, NOW)
        self.assertTrue(saved['ok'])
        self.assertTrue(self.store.save_workspace(self.alice_token, 0, first, operation, NOW)['replayed'])
        with self.assertRaises(account.ReplayMismatch):
            self.store.save_workspace(self.alice_token, 0, {'version': 1, 'sessions': []}, operation, NOW)
        self.assertFalse(self.store.save_workspace(self.alice_token, 0, first, 'synthetic-operation-00002', NOW)['ok'])
        self.assertEqual(self.store.read_workspace(self.bob_token, NOW), {'revision': 0, 'data': None})
        self.assertEqual(self.store.read_workspace(self.alice_token, NOW)['data'], first)
        self.legacy_unchanged()

    def test_oversized_history_never_overwrites_a_saved_workspace(self):
        existing = {'version': 1, 'sessions': [{'id': 'protected-synthetic'}]}
        self.assertTrue(self.store.save_workspace(self.alice_token, 0, existing, 'synthetic-capacity-start', NOW)['ok'])
        with self.assertRaises(ValueError):
            self.store.save_workspace(self.alice_token, 1, {'version': 1, 'sessions': [], 'oversizedSynthetic': 'x' * (account.MAX_WORKSPACE_BYTES + 1)}, 'synthetic-capacity-large', NOW)
        self.assertEqual(self.store.read_workspace(self.alice_token, NOW), {'revision': 1, 'data': existing})
        self.legacy_unchanged()

    def test_five_year_history_persists_without_cross_account_leakage(self):
        fixture = synthetic_long_history()
        self.assertTrue(self.store.save_workspace(self.alice_token, 0, fixture, 'synthetic-long-history-001', NOW)['ok'])
        self.assertEqual(self.store.read_workspace(self.alice_token, NOW), {'revision': 1, 'data': fixture})
        self.assertEqual(self.store.read_workspace(self.bob_token, NOW), {'revision': 0, 'data': None})
        self.legacy_unchanged()

    def test_encrypted_full_synthetic_dump_restores_to_a_separate_database(self):
        import hashlib
        from pathlib import Path
        import shutil
        import subprocess
        import tempfile
        from urllib.parse import unquote
        from psycopg import sql
        from scripts.encrypted_backup_file import transform
        dump, restore = shutil.which('pg_dump'), shutil.which('pg_restore')
        if not dump or not restore: self.fail('Disposable PostgreSQL backup tools are required')
        fixture = synthetic_long_history()
        self.assertTrue(self.store.save_workspace(self.alice_token, 0, fixture, 'synthetic-backup-history-01', NOW)['ok'])
        other = {'version': 1, 'sessions': [{'id': 'synthetic-other-owner'}], 'goals': [{'id': 'synthetic-goal'}]}
        self.assertTrue(self.store.save_workspace(self.bob_token, 0, other, 'synthetic-backup-other-001', NOW)['ok'])
        prior_codes = self.store.issue_recovery_codes(self.alice_token, self.alice_pass, NOW)
        admin = os.environ['LIFEOS_DATABASE_URL']; parsed = urlsplit(admin)
        target = 'lifeos_account_restore_' + secrets.token_hex(6)
        with self.psycopg.connect(admin, autocommit=True) as db:
            self.assertEqual(db.execute('SELECT current_database(),current_user').fetchone(), ('lifeos_test','lifeos_test'))
            db.execute(sql.SQL('CREATE DATABASE {}').format(sql.Identifier(target)))
        target_url = urlunsplit((parsed.scheme, parsed.netloc, '/' + target, '', ''))
        with self.psycopg.connect(target_url) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM pg_catalog.pg_namespace WHERE nspname NOT IN ('pg_catalog','information_schema','public') AND nspname NOT LIKE 'pg_toast%' AND nspname NOT LIKE 'pg_temp%'").fetchone()[0], 0)
        with tempfile.TemporaryDirectory(prefix='lifeos-account-backup-') as folder:
            root = Path(folder); passfile = root / 'pgpass'
            escape = lambda value: str(value).replace('\\','\\\\').replace(':','\\:')
            line = ':'.join(escape(value) for value in (parsed.hostname, parsed.port, '*', parsed.username, unquote(parsed.password))) + '\n'
            fd = os.open(passfile, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
            with os.fdopen(fd, 'w') as stream: stream.write(line)
            env = {'PATH': os.environ.get('PATH', os.defpath), 'LANG': 'C.UTF-8', 'PGHOST': parsed.hostname,
                   'PGPORT': str(parsed.port), 'PGUSER': parsed.username, 'PGPASSFILE': str(passfile), 'PGSSLMODE': 'disable'}
            archive, encrypted, restored = root / 'synthetic.dump', root / 'synthetic.dump.gpg', root / 'restored.dump'
            source_name = urlsplit(self.url).path[1:]
            subprocess.run([dump, '--format=custom', '--no-owner', '--no-acl', '--file='+str(archive), '--dbname='+source_name],
                           env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120, check=True)
            os.chmod(archive, 0o600)
            secret = secrets.token_urlsafe(32).encode()
            transform(archive, encrypted, secret)
            transform(encrypted, restored, secret, decrypt=True)
            self.assertEqual(hashlib.sha256(archive.read_bytes()).digest(), hashlib.sha256(restored.read_bytes()).digest())
            subprocess.run([restore, '--exit-on-error', '--no-owner', '--no-acl', '--dbname='+target, str(restored)],
                           env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=120, check=True)
            recovered = account.AccountStore(lambda: self.psycopg.connect(target_url, connect_timeout=5))
            self.assertTrue(recovered.verify_schema())
            # This newly created synthetic restore must not reactivate old sessions
            # or previously issued recovery codes after a historical rollback.
            with self.psycopg.connect(target_url) as db:
                db.execute('DELETE FROM lifeos_accounts_v1.sessions')
                db.execute('DELETE FROM lifeos_accounts_v1.recovery_codes')
            with self.assertRaises(PermissionError): recovered.profile(self.alice_token, NOW)
            with self.assertRaises(account.InvalidCredentials):
                recovered.recover(self.alice, prior_codes[0], secrets.token_urlsafe(24))
            alice = recovered.login(self.alice, self.alice_pass, NOW)
            bob = recovered.login(self.bob, self.bob_pass, NOW)
            restored_alice = recovered.read_workspace(alice, NOW)['data']
            fingerprint = lambda value: hashlib.sha256(json.dumps(value, sort_keys=True, separators=(',', ':')).encode()).digest()
            self.assertEqual(fingerprint(restored_alice), fingerprint(fixture))
            self.assertEqual(recovered.read_workspace(bob, NOW)['data'], other)
            with self.psycopg.connect(target_url) as db:
                self.assertEqual(db.execute('SELECT payload FROM lifeos.state').fetchall(), [('synthetic legacy sentinel',)])
        self.legacy_unchanged()

    def test_simultaneous_writers_cannot_overwrite_each_other(self):
        initial = {'version': 1, 'sessions': [{'id': 'start'}]}
        self.assertTrue(self.store.save_workspace(self.alice_token, 0, initial, 'synthetic-initial-00001', NOW)['ok'])
        barrier = threading.Barrier(2)
        results, errors = [], []
        def writer(number):
            try:
                payload = {'version': 1, 'sessions': [{'id': 'writer-' + str(number)}]}
                barrier.wait(timeout=10)
                results.append(self.store.save_workspace(self.alice_token, 1, payload,
                                   'synthetic-concurrent-' + str(number), NOW))
            except Exception as exc:
                errors.append(type(exc).__name__)
        threads = [threading.Thread(target=writer, args=(n,)) for n in (1, 2)]
        for thread in threads: thread.start()
        for thread in threads: thread.join(30)
        self.assertFalse(any(thread.is_alive() for thread in threads))
        self.assertEqual(errors, [])
        self.assertEqual(sorted(result['ok'] for result in results), [False, True])
        self.assertEqual(self.store.read_workspace(self.alice_token, NOW)['revision'], 2)
        self.assertEqual(self.store.read_workspace(self.bob_token, NOW)['revision'], 0)
        self.legacy_unchanged()

    def test_interrupted_transaction_rolls_back_before_retry(self):
        initial = {'version': 1, 'sessions': [{'id': 'before'}]}
        changed = {'version': 1, 'sessions': [{'id': 'after'}]}
        self.assertTrue(self.store.save_workspace(self.alice_token, 0, initial, 'synthetic-initial-00002', NOW)['ok'])
        class CursorProxy:
            def __init__(self, cursor): self.cursor = cursor
            def __enter__(self): self.cursor.__enter__(); return self
            def __exit__(self, *args): return self.cursor.__exit__(*args)
            def execute(self, query, *args):
                if 'INSERT INTO lifeos_accounts_v1.workspace_operations' in query:
                    raise OSError('synthetic interrupted transaction')
                return self.cursor.execute(query, *args)
            def __getattr__(self, name): return getattr(self.cursor, name)
        class ConnectionProxy:
            def __init__(self, connection): self.connection = connection
            def __enter__(self): self.connection.__enter__(); return self
            def __exit__(self, *args): return self.connection.__exit__(*args)
            def cursor(self): return CursorProxy(self.connection.cursor())
        interrupted = account.AccountStore(lambda: ConnectionProxy(self.psycopg.connect(self.url)))
        with self.assertRaises(OSError):
            interrupted.save_workspace(self.alice_token, 1, changed, 'synthetic-interrupted-0001', NOW)
        self.assertEqual(self.store.read_workspace(self.alice_token, NOW), {'revision': 1, 'data': initial})
        self.assertTrue(self.store.save_workspace(self.alice_token, 1, changed, 'synthetic-interrupted-0001', NOW)['ok'])
        self.assertEqual(self.store.read_workspace(self.alice_token, NOW), {'revision': 2, 'data': changed})
        self.legacy_unchanged()

    def test_prepared_recovery_codes_survive_lost_ack_and_conflict(self):
        previous = self.store.issue_recovery_codes(self.alice_token, self.alice_pass, NOW)
        status = self.store.recovery_code_status(self.alice_token, NOW)
        other = self.store.recovery_code_status(self.bob_token, NOW)
        self.assertEqual(status['count'], account.RECOVERY_COUNT)
        prepared = ['lifeos-' + secrets.token_urlsafe(24) for _ in range(account.RECOVERY_COUNT)]
        with self.assertRaises(account.InvalidCredentials):
            self.store.install_prepared_recovery_codes(self.alice_token, 'wrong-synthetic-password', status['revision'], prepared, NOW)
        with self.assertRaises(ValueError):
            self.store.install_prepared_recovery_codes(self.alice_token, self.alice_pass, status['revision'], [prepared[0]] * 8, NOW)
        self.assertEqual(self.store.recovery_code_status(self.alice_token, NOW), status)

        class CursorProxy:
            def __init__(self, cursor): self.cursor = cursor
            def __enter__(self): self.cursor.__enter__(); return self
            def __exit__(self, *args): return self.cursor.__exit__(*args)
            def execute(self, query, *args):
                if 'INSERT INTO lifeos_accounts_v1.recovery_codes' in query:
                    raise OSError('synthetic interrupted transaction')
                return self.cursor.execute(query, *args)
            def __getattr__(self, name): return getattr(self.cursor, name)
        class ConnectionProxy:
            def __init__(self, connection): self.connection = connection
            def __enter__(self): self.connection.__enter__(); return self
            def __exit__(self, *args): return self.connection.__exit__(*args)
            def cursor(self): return CursorProxy(self.connection.cursor())
        interrupted = account.AccountStore(lambda: ConnectionProxy(self.psycopg.connect(self.url)))
        with self.assertRaises(OSError):
            interrupted.install_prepared_recovery_codes(self.alice_token, self.alice_pass, status['revision'], prepared, NOW)
        self.assertEqual(self.store.recovery_code_status(self.alice_token, NOW), status, 'Rollback preserves the original codes')
        installed = self.store.install_prepared_recovery_codes(self.alice_token, self.alice_pass, status['revision'], prepared, NOW)
        self.assertTrue(installed['ok']); self.assertFalse(installed['replayed'])
        replay = self.store.install_prepared_recovery_codes(self.alice_token, self.alice_pass, status['revision'], prepared, NOW)
        self.assertTrue(replay['ok']); self.assertTrue(replay['replayed']); self.assertEqual(replay['revision'], installed['revision'])
        changed = ['lifeos-' + secrets.token_urlsafe(24) for _ in range(account.RECOVERY_COUNT)]
        self.assertFalse(self.store.install_prepared_recovery_codes(self.alice_token, self.alice_pass, status['revision'], changed, NOW)['ok'])
        self.assertEqual(self.store.recovery_code_status(self.alice_token, NOW)['revision'], installed['revision'])
        self.assertEqual(self.store.recovery_code_status(self.bob_token, NOW), other)
        with self.assertRaises(account.InvalidCredentials):
            self.store.recover(self.alice, previous[0], 'synthetic-recovered-password')
        self.assertTrue(self.store.recover(self.alice, prepared[0], 'synthetic-recovered-password')['recovered'])
        self.assertEqual(self.store.recovery_code_status(self.bob_token, NOW), other)
        self.legacy_unchanged()

    def test_concurrent_prepared_recovery_rotations_refuse_stale_write(self):
        status = self.store.recovery_code_status(self.alice_token, NOW)
        other = self.store.recovery_code_status(self.bob_token, NOW)
        sets = [['lifeos-' + secrets.token_urlsafe(24) for _ in range(account.RECOVERY_COUNT)] for _ in range(2)]
        barrier = threading.Barrier(2); results, errors = [], []
        def writer(codes):
            try:
                barrier.wait(timeout=10)
                results.append(self.store.install_prepared_recovery_codes(self.alice_token, self.alice_pass, status['revision'], codes, NOW))
            except Exception as exc: errors.append(type(exc).__name__)
        threads = [threading.Thread(target=writer, args=(codes,)) for codes in sets]
        for thread in threads: thread.start()
        for thread in threads: thread.join(30)
        self.assertFalse(any(thread.is_alive() for thread in threads))
        self.assertEqual(errors, []); self.assertEqual(sorted(row['ok'] for row in results), [False, True])
        winner = next(row for row in results if row['ok'])
        self.assertEqual(self.store.recovery_code_status(self.alice_token, NOW)['revision'], winner['revision'])
        self.assertEqual(self.store.recovery_code_status(self.bob_token, NOW), other)
        self.legacy_unchanged()

    def test_password_change_revokes_sessions_and_preserves_other_account(self):
        other_session = self.store.login(self.alice, self.alice_pass, NOW)
        with self.assertRaises(account.InvalidCredentials):
            self.store.change_password(self.alice_token, 'incorrect-password', 'new-synthetic-password', NOW)
        self.assertTrue(self.store.change_password(self.alice_token, self.alice_pass, 'new-synthetic-password', NOW)['changed'])
        for token in (self.alice_token, other_session):
            with self.assertRaises(PermissionError): self.store.profile(token, NOW)
        with self.assertRaises(account.InvalidCredentials): self.store.login(self.alice, self.alice_pass, NOW)
        new_token = self.store.login(self.alice, 'new-synthetic-password', NOW)
        self.assertEqual(self.store.profile(new_token, NOW)['username'], self.alice)
        self.assertEqual(self.store.profile(self.bob_token, NOW)['username'], self.bob)
        self.legacy_unchanged()

    def test_recovery_code_is_one_use_and_revokes_old_sessions(self):
        codes = self.store.issue_recovery_codes(self.alice_token, self.alice_pass, NOW)
        self.assertEqual(len(codes), account.RECOVERY_COUNT)
        with self.assertRaises(account.InvalidCredentials):
            self.store.recover(self.bob, codes[0], 'synthetic-recovered-password')
        self.assertTrue(self.store.recover(self.alice, codes[0], 'synthetic-recovered-password')['recovered'])
        with self.assertRaises(PermissionError): self.store.profile(self.alice_token, NOW)
        with self.assertRaises(account.InvalidCredentials):
            self.store.recover(self.alice, codes[0], 'another-synthetic-password')
        with self.assertRaises(account.InvalidCredentials): self.store.login(self.alice, self.alice_pass, NOW)
        self.assertEqual(self.store.profile(self.store.login(self.alice, 'synthetic-recovered-password', NOW), NOW)['username'], self.alice)
        self.assertEqual(self.store.profile(self.bob_token, NOW)['username'], self.bob)
        self.legacy_unchanged()

    def test_rate_limit_is_shared_across_clients_and_resets_after_window(self):
        pepper = secrets.token_bytes(32)
        for number in range(8):
            self.assertTrue(self.store.allow_auth_attempt('synthetic-client-' + str(number), self.alice, pepper, NOW))
        self.assertFalse(self.store.allow_auth_attempt('synthetic-different-client', self.alice, pepper, NOW))
        self.assertTrue(self.store.allow_auth_attempt('synthetic-different-client', self.alice, pepper, NOW + timedelta(minutes=16)))
        with self.assertRaises(ValueError):
            self.store.allow_auth_attempt('synthetic-client', self.alice, b'short', NOW)
        with self.psycopg.connect(self.url) as db:
            row = db.execute('SELECT bucket FROM lifeos_accounts_v1.auth_attempts LIMIT 1').fetchone()
            self.assertEqual(len(row[0]), 32)
        self.legacy_unchanged()

    def test_account_boundary_uses_owner_scoped_postgres_records(self):
        from personal_account_api_postgres_v1 import PostgresAccountApi, ROUTES, PREFIX
        from personal_account_http_v117 import AccountBoundary
        origin = 'https://synthetic.invalid'
        api = PostgresAccountApi(self.store, secrets.token_bytes(32))
        boundary = AccountBoundary(None, origin, api=api, routes=ROUTES)
        client = 'synthetic-client-' + secrets.token_hex(4)
        def request(method, path, body=None, token=None, request_origin=origin):
            headers = {'Origin': request_origin, 'Content-Type': 'application/json'}
            if token is not None: headers['Authorization'] = 'Bearer ' + token
            raw = json.dumps(body).encode() if body is not None else None
            return boundary.route(method, PREFIX + path, headers, raw, client=client, now=NOW)
        user = 'cara_' + secrets.token_hex(4)
        password = 'synthetic-password-cara'
        self.assertEqual(request('POST', '/register', {'username': user, 'password': password, 'displayName': 'Synthetic Cara'})[0], 201)
        status, response = request('POST', '/login', {'username': user, 'password': password})
        self.assertEqual(status, 200)
        token = response['token']
        payload = {'revision': 0, 'data': {'version': 1, 'sessions': [{'id': 'cara-only'}]},
                   'operationId': 'synthetic-boundary-operation'}
        self.assertEqual(request('PUT', '/workspace', payload, token)[0], 200)
        self.assertEqual(request('GET', '/workspace', token=token)[1]['revision'], 1)
        self.assertEqual(request('GET', '/workspace', token=self.bob_token)[1]['revision'], 0)
        self.assertEqual(request('GET', '/workspace', token=token, request_origin='https://attacker.invalid')[0], 403)
        self.assertEqual(request('POST', '/password', {'currentPassword': password, 'newPassword': 'new-synthetic-cara-password'}, token)[0], 200)
        self.assertEqual(request('GET', '/workspace', token=token)[0], 403)
        self.legacy_unchanged()

    def test_session_expiring_while_waiting_for_a_lock_cannot_read_or_write(self):
        # A session may expire while a transaction is waiting for its owner row.
        # Use a real lock and database clock; this only runs on a disposable DB.
        from personal_account_api_postgres_v1 import PostgresAccountApi
        token = self.store.login(self.alice, self.alice_pass)
        owner = self.store.profile(token)['accountId']
        digest = account._digest(token)
        with self.psycopg.connect(self.url) as db:
            db.execute("UPDATE lifeos_accounts_v1.sessions SET expires_at=clock_timestamp()+interval '4 seconds' WHERE token_hash=%s", (digest,))
        app_name = 'expiry_' + secrets.token_hex(4)
        waiting_store = account.AccountStore(lambda: self.psycopg.connect(self.url, connect_timeout=5, application_name=app_name))
        api = PostgresAccountApi(waiting_store, secrets.token_bytes(32))
        result = {}
        def read():
            try: result['read'] = waiting_store.profile(token)
            except Exception as error: result['read'] = error
        def write():
            result['write'] = api.handle('PUT', '/workspace/bound', {'accountId': owner, 'revision': 0,
                'operationId': 'synthetic-expiry-operation', 'data': {'version': 1, 'sessions': [{'id': 'must-not-save'}]}},
                bearer='Bearer ' + token, client='synthetic')
        holder = self.psycopg.connect(self.url)
        workers = [threading.Thread(target=read), threading.Thread(target=write)]
        try:
            holder.execute('SELECT id FROM lifeos_accounts_v1.users WHERE id=%s FOR UPDATE', (owner,))
            for worker in workers: worker.start()
            with self.psycopg.connect(self.url, autocommit=True) as monitor:
                deadline = time.monotonic() + 8
                while time.monotonic() < deadline:
                    blocked = monitor.execute("SELECT count(*) FROM pg_stat_activity WHERE application_name=%s AND wait_event_type='Lock'", (app_name,)).fetchone()[0]
                    if blocked == 2: break
                    time.sleep(.02)
                self.assertEqual(blocked, 2, 'Both synthetic requests must wait on the owner lock before expiry')
                while time.monotonic() < deadline:
                    expired = monitor.execute('SELECT clock_timestamp()>=expires_at FROM lifeos_accounts_v1.sessions WHERE token_hash=%s', (digest,)).fetchone()[0]
                    if expired: break
                    time.sleep(.02)
                self.assertTrue(expired, 'The synthetic session must expire while both requests wait')
        finally:
            holder.rollback(); holder.close()
            for worker in workers: worker.join(timeout=10)
        self.assertTrue(all(not worker.is_alive() for worker in workers), 'Locked requests should finish')
        self.assertEqual((isinstance(result.get('read'), PermissionError), result.get('write', (None,))[0]),
                         (True, 403), 'Expired requests must neither read nor write after waiting')
        fresh = self.store.login(self.alice, self.alice_pass)
        self.assertEqual(self.store.read_workspace(fresh, expected_account_id=owner), {'revision': 0, 'data': None})
        self.legacy_unchanged()

    def test_signout_waits_for_inflight_write_then_prevents_new_writes(self):
        # A sign-out must not return while a previously authorized write is
        # still uncommitted; later requests with that token must be refused.
        token = self.store.login(self.alice, self.alice_pass)
        account_id = self.store.profile(token)['accountId']
        entered, release = threading.Event(), threading.Event()
        saving_store = account.AccountStore(lambda: self.psycopg.connect(self.url, connect_timeout=5))
        def pause_after_authorization(cur, saved_token, now=None, *, exclusive=False):
            actor = account.AccountStore._actor(cur, saved_token, now, exclusive=exclusive)
            if exclusive:
                entered.set()
                if not release.wait(10): raise RuntimeError('Synthetic write was not released')
            return actor
        saving_store._actor = pause_after_authorization
        app_name = 'logout_' + secrets.token_hex(4)
        signing_out = account.AccountStore(lambda: self.psycopg.connect(self.url, connect_timeout=5, application_name=app_name))
        result = {}
        initial = {'version': 1, 'sessions': [{'id': 'authorized-before-signout'}]}
        def save():
            try: result['save'] = saving_store.save_workspace(token, 0, initial, 'synthetic-signout-operation', expected_account_id=account_id)
            except Exception as error: result['save'] = error
        def signout():
            try: result['logout'] = signing_out.logout(token)
            except Exception as error: result['logout'] = error
        writer, logout = threading.Thread(target=save), threading.Thread(target=signout)
        try:
            writer.start()
            self.assertTrue(entered.wait(8), 'The synthetic write must acquire the account and session locks')
            logout.start()
            with self.psycopg.connect(self.url, autocommit=True) as monitor:
                deadline = time.monotonic() + 8
                while time.monotonic() < deadline:
                    blocked = monitor.execute("SELECT count(*) FROM pg_stat_activity WHERE application_name=%s AND wait_event_type='Lock'", (app_name,)).fetchone()[0]
                    if blocked: break
                    time.sleep(.02)
                self.assertEqual(blocked, 1, 'Sign-out waits for the already-authorized transaction')
                self.assertNotIn('logout', result, 'Sign-out cannot report success before the transaction completes')
        finally:
            release.set(); writer.join(timeout=10)
            if logout.ident is not None: logout.join(timeout=10)
        self.assertFalse(writer.is_alive())
        self.assertFalse(logout.is_alive())
        self.assertEqual(result.get('save', {}).get('revision'), 1)
        self.assertEqual(result.get('logout'), {'signedOut': True})
        with self.assertRaises(PermissionError): self.store.read_workspace(token)
        with self.assertRaises(PermissionError): self.store.save_workspace(token, 1, {'version': 1}, 'synthetic-after-signout', expected_account_id=account_id)
        fresh = self.store.login(self.alice, self.alice_pass)
        self.assertEqual(self.store.read_workspace(fresh, expected_account_id=account_id)['data'], initial)
        self.assertEqual(self.store.read_workspace(self.bob_token, NOW), {'revision': 0, 'data': None})
        self.legacy_unchanged()

    def test_expired_and_signed_out_sessions_cannot_read(self):
        with self.assertRaises(PermissionError): self.store.read_workspace(self.alice_token, NOW + timedelta(hours=12))
        self.store.logout(self.alice_token)
        with self.assertRaises(PermissionError): self.store.profile(self.alice_token, NOW)
        self.assertEqual(self.store.profile(self.bob_token, NOW)['username'], self.bob)
        self.legacy_unchanged()


if __name__ == '__main__': unittest.main()
