"""Opt-in V117-compatible account API over the isolated PostgreSQL store.

Not mounted or deployed. An HTTP boundary must enforce HTTPS, same-origin/CSRF,
no-store and size limits. Legacy shared-workspace APIs must never be treated as
account-scoped. Social routes remain on their existing implementation until a
separate PostgreSQL adapter is verified.
"""
import json
from datetime import datetime, timezone

from personal_account_postgres_v1 import InvalidCredentials, ReplayMismatch, MAX_WORKSPACE_BYTES

PREFIX = '/api/account/v117'
MAX_REQUEST = MAX_WORKSPACE_BYTES + 4096
ROUTES = frozenset((('POST', '/register'), ('POST', '/login'), ('POST', '/logout'),
                    ('GET', '/workspace'), ('PUT', '/workspace'),
                    ('POST', '/workspace/read'), ('PUT', '/workspace/bound'),
                    ('GET', '/profile'), ('PUT', '/profile'), ('POST', '/password'),
                    ('GET', '/recovery/codes/status'), ('POST', '/recovery/codes/prepared'), ('POST', '/recover')))


class PostgresAccountApi:
    def __init__(self, store, rate_key):
        if not isinstance(rate_key, bytes) or len(rate_key) < 32:
            raise ValueError('A secret rate-limit key is required')
        self.store = store
        self.rate_key = rate_key

    @staticmethod
    def _fields(body, expected):
        if not isinstance(body, dict) or set(body) != set(expected):
            raise ValueError('Invalid request')
        return body

    @staticmethod
    def _token(header):
        if not isinstance(header, str) or not header.startswith('Bearer '):
            raise PermissionError('Authentication required')
        token = header[7:]
        if not token or len(token) > 200:
            raise PermissionError('Authentication required')
        return token

    def handle(self, method, path, body=None, bearer=None, client='unknown', now=None):
        if (method, path) not in ROUTES:
            return 404, {'error': 'Not found'}
        timestamp = datetime.now(timezone.utc) if now is None else now
        try:
            if body is not None:
                encoded = json.dumps(body, ensure_ascii=False, allow_nan=False, separators=(',', ':')).encode('utf-8')
                if len(encoded) > MAX_REQUEST:
                    return 413, {'error': 'Request exceeds size limit'}
            if path in ('/register', '/login', '/recover'):
                username = body.get('username', '') if isinstance(body, dict) else ''
                if not self.store.allow_auth_attempt(client, username, self.rate_key, timestamp):
                    return 429, {'error': 'Too many attempts. Try again later.'}
                if path == '/register':
                    fields = self._fields(body, ('username', 'password', 'displayName'))
                    return 201, self.store.register(fields['username'], fields['password'], fields['displayName'])
                if path == '/login':
                    fields = self._fields(body, ('username', 'password'))
                    token = self.store.login(fields['username'], fields['password'], timestamp)
                    return 200, {'token': token, 'expiresIn': 43200, 'storage': 'memory-only'}
                fields = self._fields(body, ('username', 'code', 'newPassword'))
                return 200, self.store.recover(fields['username'], fields['code'], fields['newPassword'])
            token = self._token(bearer)
            if path in ('/password', '/recovery/codes/prepared'):
                if not self.store.allow_auth_attempt(client, 'session:' + token, self.rate_key, timestamp):
                    return 429, {'error': 'Too many attempts. Try again later.'}
            if path == '/logout':
                self._fields(body, ())
                return 200, self.store.logout(token)
            if path == '/profile':
                if method == 'GET':
                    return 200, self.store.profile(token, timestamp)
                fields = self._fields(body, ('revision', 'displayName'))
                result = self.store.update_profile(token, fields['revision'], fields['displayName'], timestamp)
                return (200 if result['ok'] else 409), result
            if path == '/workspace':
                if method == 'GET':
                    return 200, self.store.read_workspace(token, timestamp)
                fields = self._fields(body, ('revision', 'data', 'operationId'))
                result = self.store.save_workspace(token, fields['revision'], fields['data'], fields['operationId'], timestamp)
                return (200 if result['ok'] else 409), result
            if path == '/workspace/read':
                fields = self._fields(body, ('accountId',))
                return 200, self.store.read_workspace(token, timestamp, expected_account_id=fields['accountId'])
            if path == '/workspace/bound':
                fields = self._fields(body, ('accountId', 'revision', 'data', 'operationId'))
                result = self.store.save_workspace(token, fields['revision'], fields['data'], fields['operationId'], timestamp,
                                                   expected_account_id=fields['accountId'])
                return (200 if result['ok'] else 409), result
            if path == '/password':
                fields = self._fields(body, ('currentPassword', 'newPassword'))
                return 200, self.store.change_password(token, fields['currentPassword'], fields['newPassword'], timestamp)
            if path == '/recovery/codes/status':
                return 200, self.store.recovery_code_status(token, timestamp)
            if path == '/recovery/codes/prepared':
                fields = self._fields(body, ('currentPassword', 'expectedRevision', 'codes'))
                result = self.store.install_prepared_recovery_codes(token, fields['currentPassword'], fields['expectedRevision'], fields['codes'], timestamp)
                return (200 if result['ok'] else 409), result
        except (InvalidCredentials, PermissionError):
            return 403, {'error': 'Invalid credentials or unavailable session'}
        except ReplayMismatch:
            return 409, {'error': 'Operation ID conflicts with an earlier request'}
        except (ValueError, TypeError, UnicodeError, OverflowError):
            return 400, {'error': 'Invalid request or unavailable action'}
        except Exception:
            # Driver errors may contain URLs, credentials or user records.
            return 503, {'error': 'Account service unavailable; no save confirmed'}
        return 404, {'error': 'Not found'}
