"""Request-boundary tests for the unmounted PostgreSQL account API."""
import json
import secrets
import unittest
from datetime import datetime, timezone

from personal_account_api_postgres_v1 import PostgresAccountApi, ROUTES, PREFIX
from personal_account_http_v117 import AccountBoundary
from personal_account_postgres_v1 import InvalidCredentials, ReplayMismatch

NOW = datetime(2026, 12, 5, tzinfo=timezone.utc)
ORIGIN = 'https://synthetic.invalid'


class FakeStore:
    def __init__(self): self.allow = True
    def allow_auth_attempt(self, *args): return self.allow
    def register(self, *args): return {'created': True}
    def login(self, *args): return 'synthetic-session-token-only'
    def logout(self, *args): return {'signedOut': True}
    def profile(self, *args): return {'accountId': 'a' * 32, 'username': 'synthetic', 'displayName': 'Sample', 'revision': 1}
    def update_profile(self, token, revision, name, now): return {'ok': revision == 1, 'revision': 2}
    def read_workspace(self, *args, **kwargs):
        if 'expected_account_id' in kwargs and kwargs['expected_account_id'] != 'a' * 32: raise PermissionError()
        return {'revision': 0, 'data': None}
    def save_workspace(self, token, revision, data, operation, now, **kwargs):
        if 'expected_account_id' in kwargs and kwargs['expected_account_id'] != 'a' * 32: raise PermissionError()
        if operation == 'conflicting-operation': raise ReplayMismatch()
        return {'ok': revision == 0, 'revision': 1, 'replayed': False}
    def change_password(self, *args): return {'changed': True, 'sessionsRevoked': True}
    def recovery_code_status(self, *args): return {'revision': 'a' * 64, 'count': 8}
    def install_prepared_recovery_codes(self, token, password, expected, codes, now): return {'ok': expected == 'a' * 64, 'revision': 'b' * 64, 'replayed': False}
    def recover(self, *args): return {'recovered': True, 'sessionsRevoked': True}


class PostgresBoundaryTests(unittest.TestCase):
    def setUp(self):
        self.store = FakeStore()
        self.api = PostgresAccountApi(self.store, secrets.token_bytes(32))
        self.boundary = AccountBoundary(None, ORIGIN, api=self.api, routes=ROUTES)
        self.headers = {'Origin': ORIGIN, 'Content-Type': 'application/json',
                        'Authorization': 'Bearer synthetic-session-token-only'}

    def call(self, method, path, body=None, headers=None):
        raw = json.dumps(body).encode() if body is not None else None
        return self.boundary.route(method, PREFIX + path, headers or self.headers, raw, client='synthetic-client', now=NOW)

    def test_strict_origin_methods_and_body(self):
        self.assertEqual(self.call('POST', '/login', {'username': 'synthetic', 'password': 'synthetic-password'},
                                   {'Origin': 'https://attacker.invalid', 'Content-Type': 'application/json'})[0], 403)
        self.assertEqual(self.call('GET', '/profile', headers={'Origin': ORIGIN, 'Sec-Fetch-Site': 'cross-site'})[0], 403)
        self.assertEqual(self.call('POST', '/login', {'username': 'synthetic', 'password': 'synthetic-password'},
                                   {'Origin': ORIGIN, 'Content-Type': 'text/plain'})[0], 415)
        self.assertEqual(self.boundary.route('POST', PREFIX + '/login', self.headers, b'{', now=NOW)[0], 400)
        self.assertEqual(self.call('DELETE', '/profile')[0], 404)
        self.assertEqual(self.call('GET', '/friends/inbox')[0], 404)

    def test_profile_workspace_and_recovery_routing(self):
        self.assertEqual(self.call('GET', '/profile')[0], 200)
        self.assertEqual(self.call('PUT', '/profile', {'revision': 9, 'displayName': 'Sample'})[0], 409)
        self.assertEqual(self.call('PUT', '/workspace', {'revision': 0, 'data': {'version': 1}, 'operationId': 'synthetic-operation'})[0], 200)
        self.assertEqual(self.call('PUT', '/workspace', {'revision': 0, 'data': {'version': 1}, 'operationId': 'conflicting-operation'})[0], 409)
        self.assertEqual(self.call('POST', '/recovery/codes', {'currentPassword': 'synthetic-password'})[0], 404)
        status, result = self.call('GET', '/recovery/codes/status')
        self.assertEqual(status, 200); self.assertEqual(result['revision'], 'a' * 64)
        prepared = {'currentPassword': 'synthetic-password', 'expectedRevision': 'a' * 64,
                    'codes': ['lifeos-' + str(i) * 32 for i in range(8)]}
        self.assertEqual(self.call('POST', '/recovery/codes/prepared', prepared)[0], 200)
        self.assertEqual(self.call('POST', '/recovery/codes/prepared', dict(prepared, expectedRevision='c' * 64))[0], 409)
        self.assertEqual(self.call('POST', '/recovery/codes/prepared', dict(prepared, unexpected=True))[0], 400)
        self.assertEqual(self.call('GET', '/workspace', headers={'Origin': ORIGIN})[0], 403)
        owner = 'a' * 32
        self.assertEqual(self.call('POST', '/workspace/read', {'accountId': owner})[0], 200)
        self.assertEqual(self.call('POST', '/workspace/read', {'accountId': None})[0], 403)
        self.assertEqual(self.call('POST', '/workspace/read', {'accountId': 'b' * 32})[0], 403)
        self.assertEqual(self.call('POST', '/workspace/read', {})[0], 400)
        bound = {'accountId': owner, 'revision': 0, 'data': {'version': 1}, 'operationId': 'synthetic-operation'}
        self.assertEqual(self.call('PUT', '/workspace/bound', bound)[0], 200)
        self.assertEqual(self.call('PUT', '/workspace/bound', dict(bound, accountId=None))[0], 403)
        self.assertEqual(self.call('PUT', '/workspace/bound', dict(bound, accountId='b' * 32))[0], 403)
        self.assertEqual(self.call('PUT', '/workspace/bound', dict(bound, unexpected=True))[0], 400)

    def test_live_session_check_does_not_freeze_time_at_request_start(self):
        observed = []
        def profile(token, now):
            observed.append(now)
            return {'accountId': 'a' * 32, 'username': 'synthetic', 'displayName': 'Sample', 'revision': 1}
        self.store.profile = profile
        self.assertEqual(self.api.handle('GET', '/profile', bearer='Bearer synthetic-session-token-only')[0], 200)
        self.assertIsNone(observed[-1], 'A live request must check expiry after database locks, not at request start')
        self.assertEqual(self.api.handle('GET', '/profile', bearer='Bearer synthetic-session-token-only', now=NOW)[0], 200)
        self.assertEqual(observed[-1], NOW, 'Explicit synthetic test clocks remain supported')

    def test_rate_limit_and_error_redaction(self):
        self.store.allow = False
        self.assertEqual(self.call('POST', '/login', {'username': 'synthetic', 'password': 'synthetic-password'})[0], 429)
        self.store.allow = True
        def fail(*args): raise RuntimeError('fake-database-secret-value')
        self.store.login = fail
        status, body = self.call('POST', '/login', {'username': 'synthetic', 'password': 'synthetic-password'})
        self.assertEqual(status, 503)
        self.assertNotIn('fake-database-secret-value', str(body))
        def invalid(*args): raise InvalidCredentials()
        self.store.login = invalid
        self.assertEqual(self.call('POST', '/login', {'username': 'synthetic', 'password': 'synthetic-password'})[0], 403)


if __name__ == '__main__': unittest.main()
