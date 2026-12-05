"""PostgreSQL implementation of the isolated account/workspace domain.

This is not mounted in the application yet. The caller must provide a reviewed
connection factory, enforce HTTPS, same-origin/CSRF, rate limits and no-store
responses, and never fall back to the legacy shared workspace. This module does
not migrate existing accounts or personal data.
"""
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import json
import re
import secrets
import unicodedata

from personal_account_workspace_v115 import _validate as validate_workspace
from personal_social_isolated_v114 import _handle as validate_username

SCHEMA = 'lifeos_accounts_v1'
_UNBOUND = object()
SESSION_TTL = timedelta(hours=12)
RECOVERY_COUNT = 8
MAX_WORKSPACE_BYTES = 8_000_000  # Synthetic PostgreSQL mode only.
PASSWORD_SCHEME = 'scrypt-n32768-r8-p3-v1'
OPERATION_RE = re.compile(r'[A-Za-z0-9_-]{16,100}\Z')
PREPARED_RECOVERY_RE = re.compile(r'lifeos-[A-Za-z0-9_-]{32}\Z')
EXPECTED_COLUMNS = {
    'schema_meta': ('id', 'version'),
    'users': ('id', 'username', 'display_name', 'profile_revision', 'salt', 'password_hash', 'password_scheme', 'created_at'),
    'sessions': ('token_hash', 'user_id', 'expires_at', 'created_at'),
    'recovery_codes': ('user_id', 'code_hash', 'created_at'),
    'auth_attempts': ('bucket', 'window_start', 'attempts'),
    'workspaces': ('user_id', 'revision', 'payload', 'updated_at'),
    'workspace_operations': ('user_id', 'operation_id', 'expected_revision', 'payload_hash', 'resulting_revision', 'created_at'),
}


class InvalidCredentials(Exception):
    """The supplied account credentials or recovery code were not accepted."""


class ReplayMismatch(Exception):
    """An operation ID was reused for a different request."""


def _now(value=None):
    if value is None:
        return datetime.now(timezone.utc)
    if not isinstance(value, datetime) or value.tzinfo is None:
        raise ValueError('An aware timestamp is required')
    return value.astimezone(timezone.utc)


def _password(password, salt):
    if not isinstance(password, str) or not 12 <= len(password) <= 128:
        raise ValueError('Password must contain 12–128 characters')
    return hashlib.scrypt(password.encode('utf-8'), salt=salt, n=2**15, r=8, p=3,
                          maxmem=128 * 1024 * 1024, dklen=32)


def _candidate(password, salt):
    # Invalid password inputs still perform the same work as a missing user.
    valid = isinstance(password, str) and 12 <= len(password) <= 128
    return _password(password if valid else 'invalid-password-placeholder', salt), valid


def _digest(value):
    if not isinstance(value, str) or not 16 <= len(value) <= 200 or not value.isascii():
        raise PermissionError('Invalid or expired session')
    return hashlib.sha256(value.encode('ascii')).digest()


def _display_name(value):
    if not isinstance(value, str):
        raise ValueError('Invalid profile name')
    value = value.strip()
    if not 1 <= len(value) <= 80 or any(unicodedata.category(c).startswith('C') for c in value):
        raise ValueError('Invalid profile name')
    return value


def _canonical(data):
    # Preserve the existing validated workspace format, including unknown fields.
    if not isinstance(data, dict) or type(data.get('version')) is not int or data['version'] != 1:
        raise ValueError('Invalid workspace version')
    encoded = validate_workspace(data, max_bytes=MAX_WORKSPACE_BYTES)
    return json.dumps(json.loads(encoded), ensure_ascii=False, sort_keys=True, separators=(',', ':'), allow_nan=False)


class AccountStore:
    def __init__(self, connect):
        if not callable(connect):
            raise TypeError('A reviewed connection factory is required')
        self.connect = connect

    def initialize(self):
        """Add only the isolated account schema; never read or rewrite legacy state."""
        with self.connect() as db:
            with db.cursor() as cur:
                cur.execute('SELECT to_regnamespace(%s)', (SCHEMA,))
                exists = cur.fetchone()[0] is not None
                if exists:
                    cur.execute('SELECT to_regclass(%s)', (SCHEMA + '.schema_meta',))
                    if cur.fetchone()[0] is None:
                        raise RuntimeError('Existing account schema requires review before initialization')
                    cur.execute('SELECT version FROM lifeos_accounts_v1.schema_meta WHERE id=1')
                    if cur.fetchone() != (1,):
                        raise RuntimeError('Unsupported account schema version')
                else:
                    cur.execute('CREATE SCHEMA lifeos_accounts_v1')
                    cur.execute('''CREATE TABLE lifeos_accounts_v1.schema_meta (
                        id integer PRIMARY KEY CHECK(id=1), version integer NOT NULL CHECK(version=1))''')
                    cur.execute('INSERT INTO lifeos_accounts_v1.schema_meta(id,version) VALUES (1,1)')
                cur.execute('''CREATE TABLE IF NOT EXISTS lifeos_accounts_v1.users (
                    id text PRIMARY KEY, username text NOT NULL UNIQUE,
                    display_name text NOT NULL, profile_revision bigint NOT NULL CHECK(profile_revision>=1),
                    salt bytea NOT NULL, password_hash bytea NOT NULL, password_scheme text NOT NULL,
                    created_at timestamptz NOT NULL DEFAULT now())''')
                cur.execute('''CREATE TABLE IF NOT EXISTS lifeos_accounts_v1.sessions (
                    token_hash bytea PRIMARY KEY, user_id text NOT NULL REFERENCES lifeos_accounts_v1.users(id),
                    expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now())''')
                cur.execute('CREATE INDEX IF NOT EXISTS account_sessions_user_idx ON lifeos_accounts_v1.sessions(user_id)')
                cur.execute('''CREATE TABLE IF NOT EXISTS lifeos_accounts_v1.recovery_codes (
                    user_id text NOT NULL REFERENCES lifeos_accounts_v1.users(id),
                    code_hash bytea NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
                    PRIMARY KEY(user_id,code_hash))''')
                cur.execute('''CREATE TABLE IF NOT EXISTS lifeos_accounts_v1.auth_attempts (
                    bucket bytea PRIMARY KEY, window_start timestamptz NOT NULL,
                    attempts bigint NOT NULL CHECK(attempts>=1))''')
                cur.execute('''CREATE TABLE IF NOT EXISTS lifeos_accounts_v1.workspaces (
                    user_id text PRIMARY KEY REFERENCES lifeos_accounts_v1.users(id),
                    revision bigint NOT NULL CHECK(revision>=1), payload jsonb NOT NULL,
                    updated_at timestamptz NOT NULL DEFAULT now())''')
                cur.execute('''CREATE TABLE IF NOT EXISTS lifeos_accounts_v1.workspace_operations (
                    user_id text NOT NULL REFERENCES lifeos_accounts_v1.users(id), operation_id text NOT NULL,
                    expected_revision bigint NOT NULL, payload_hash bytea NOT NULL,
                    resulting_revision bigint NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
                    PRIMARY KEY(user_id,operation_id))''')

    def verify_schema(self):
        """Read-only startup check; never initialize or migrate an existing database."""
        with self.connect() as db:
            with db.cursor() as cur:
                cur.execute('SET TRANSACTION READ ONLY')
                cur.execute('SELECT version FROM lifeos_accounts_v1.schema_meta WHERE id=1')
                if cur.fetchone() != (1,):
                    raise RuntimeError('Unsupported account schema version')
                cur.execute("SELECT table_name,column_name FROM information_schema.columns "
                            "WHERE table_schema=%s ORDER BY table_name,ordinal_position", (SCHEMA,))
                actual = cur.fetchall()
                expected = [(table, column) for table in sorted(EXPECTED_COLUMNS)
                            for column in EXPECTED_COLUMNS[table]]
                if actual != expected:
                    raise RuntimeError('Account schema requires review')
            db.rollback()
        return True

    def allow_auth_attempt(self, client, username, pepper, now=None):
        """Apply shared fixed-window limits without storing raw client IDs or names."""
        if not isinstance(pepper, bytes) or len(pepper) < 32:
            raise ValueError('A secret rate-limit key is required')
        client = client.strip().lower()[:100] if isinstance(client, str) and client.strip() else 'unknown'
        username = username.strip().lower()[:100] if isinstance(username, str) and username.strip() else 'invalid'
        timestamp = _now(now)
        cutoff = timestamp - timedelta(minutes=15)
        buckets = (('global', 'all', 1000), ('client', client, 30), ('account', username, 8))
        with self.connect() as db:
            with db.cursor() as cur:
                for kind, value, limit in buckets:
                    key = hmac.new(pepper, (kind + '\0' + value).encode('utf-8'), hashlib.sha256).digest()
                    cur.execute('''INSERT INTO lifeos_accounts_v1.auth_attempts AS a
                        (bucket,window_start,attempts) VALUES (%s,%s,1)
                        ON CONFLICT(bucket) DO UPDATE SET
                        window_start=CASE WHEN a.window_start<=%s THEN EXCLUDED.window_start ELSE a.window_start END,
                        attempts=CASE WHEN a.window_start<=%s THEN 1 ELSE a.attempts+1 END
                        RETURNING attempts''', (key, timestamp, cutoff, cutoff))
                    if cur.fetchone()[0] > limit:
                        return False
        return True

    def register(self, username, password, display_name):
        username = validate_username(username)
        display_name = _display_name(display_name)
        salt = secrets.token_bytes(16)
        hashed = _password(password, salt)
        user_id = secrets.token_hex(16)
        with self.connect() as db:
            with db.cursor() as cur:
                cur.execute('''INSERT INTO lifeos_accounts_v1.users
                    (id,username,display_name,profile_revision,salt,password_hash,password_scheme)
                    VALUES (%s,%s,%s,1,%s,%s,%s) ON CONFLICT(username) DO NOTHING RETURNING id''',
                    (user_id, username, display_name, salt, hashed, PASSWORD_SCHEME))
                if cur.fetchone() is None:
                    raise ValueError('Account could not be created')
        return {'created': True}

    def login(self, username, password, now=None):
        try:
            username = validate_username(username)
        except (ValueError, TypeError):
            username = ''
        with self.connect() as db:
            with db.cursor() as cur:
                cur.execute('SELECT id,salt,password_hash,password_scheme FROM lifeos_accounts_v1.users WHERE username=%s FOR UPDATE', (username,))
                row = cur.fetchone()
                salt = bytes(row[1]) if row else bytes(16)
                candidate, valid = _candidate(password, salt)
                if not row or row[3] != PASSWORD_SCHEME or not valid or not hmac.compare_digest(candidate, bytes(row[2])):
                    raise InvalidCredentials('Invalid credentials')
                # Use one authoritative clock after the credential check and any
                # lock wait. An explicit clock is reserved for isolated tests.
                if now is None:
                    cur.execute('SELECT clock_timestamp()')
                    timestamp = cur.fetchone()[0]
                else:
                    timestamp = _now(now)
                token = secrets.token_urlsafe(32)
                cur.execute('INSERT INTO lifeos_accounts_v1.sessions(token_hash,user_id,expires_at) VALUES (%s,%s,%s)',
                            (_digest(token), row[0], timestamp + SESSION_TTL))
        return token

    @staticmethod
    def _actor(cur, token, now=None, *, exclusive=False):
        lock = 'UPDATE' if exclusive else 'SHARE'
        cur.execute('''SELECT u.id,u.username,u.display_name,u.profile_revision,u.salt,u.password_hash,u.password_scheme,s.expires_at
            FROM lifeos_accounts_v1.users u JOIN lifeos_accounts_v1.sessions s ON s.user_id=u.id
            WHERE s.token_hash=%s FOR ''' + lock + ' OF u,s', (_digest(token),))
        row = cur.fetchone()
        if row is None:
            raise PermissionError('Invalid or expired session')
        # Do not freeze authorization time before a database connection or row
        # lock wait. This check occurs while both account and session are locked.
        if now is None:
            cur.execute('SELECT clock_timestamp()')
            timestamp = cur.fetchone()[0]
        else:
            timestamp = _now(now)
        if row[7] <= timestamp:
            raise PermissionError('Invalid or expired session')
        return row[:7]

    def logout(self, token):
        digest = _digest(token)
        with self.connect() as db:
            with db.cursor() as cur:
                cur.execute('DELETE FROM lifeos_accounts_v1.sessions WHERE token_hash=%s', (digest,))
        return {'signedOut': True}

    def profile(self, token, now=None):
        with self.connect() as db:
            with db.cursor() as cur:
                row = self._actor(cur, token, now)
                return {'accountId': row[0], 'username': row[1], 'displayName': row[2], 'revision': row[3]}

    def update_profile(self, token, expected, display_name, now=None):
        if type(expected) is not int or expected < 1:
            raise ValueError('Invalid profile revision')
        display_name = _display_name(display_name)
        with self.connect() as db:
            with db.cursor() as cur:
                row = self._actor(cur, token, now, exclusive=True)
                cur.execute('''UPDATE lifeos_accounts_v1.users SET display_name=%s,profile_revision=profile_revision+1
                    WHERE id=%s AND profile_revision=%s RETURNING profile_revision''', (display_name, row[0], expected))
                result = cur.fetchone()
                if result:
                    return {'ok': True, 'revision': result[0]}
                return {'ok': False, 'revision': row[3]}

    @staticmethod
    def _require_owner(user, expected):
        if expected is not _UNBOUND and (not isinstance(expected, str) or not re.fullmatch(r'[a-f0-9]{32}', expected)
                                     or not hmac.compare_digest(user[0], expected)):
            raise PermissionError('Account identity did not match')

    def read_workspace(self, token, now=None, *, expected_account_id=_UNBOUND):
        with self.connect() as db:
            with db.cursor() as cur:
                user = self._actor(cur, token, now)
                self._require_owner(user, expected_account_id)
                cur.execute('SELECT revision,payload FROM lifeos_accounts_v1.workspaces WHERE user_id=%s', (user[0],))
                row = cur.fetchone()
                return {'revision': row[0], 'data': row[1]} if row else {'revision': 0, 'data': None}

    def save_workspace(self, token, expected, data, operation_id, now=None, *, expected_account_id=_UNBOUND):
        from psycopg.types.json import Jsonb
        if type(expected) is not int or expected < 0:
            raise ValueError('Invalid workspace revision')
        if not isinstance(operation_id, str) or not OPERATION_RE.fullmatch(operation_id):
            raise ValueError('Invalid workspace operation ID')
        encoded = _canonical(data)
        fingerprint = hashlib.sha256(encoded.encode('utf-8')).digest()
        with self.connect() as db:
            with db.cursor() as cur:
                user = self._actor(cur, token, now, exclusive=True)
                self._require_owner(user, expected_account_id)
                cur.execute('''SELECT expected_revision,payload_hash,resulting_revision
                    FROM lifeos_accounts_v1.workspace_operations WHERE user_id=%s AND operation_id=%s''',
                    (user[0], operation_id))
                receipt = cur.fetchone()
                if receipt:
                    if receipt[0] != expected or not hmac.compare_digest(bytes(receipt[1]), fingerprint):
                        raise ReplayMismatch('Operation ID does not match the original request')
                    return {'ok': True, 'revision': receipt[2], 'replayed': True}
                if expected == 0:
                    cur.execute('''INSERT INTO lifeos_accounts_v1.workspaces(user_id,revision,payload)
                        VALUES (%s,1,%s) ON CONFLICT(user_id) DO NOTHING RETURNING revision''',
                        (user[0], Jsonb(json.loads(encoded))))
                else:
                    cur.execute('''UPDATE lifeos_accounts_v1.workspaces SET revision=revision+1,
                        payload=%s,updated_at=now() WHERE user_id=%s AND revision=%s RETURNING revision''',
                        (Jsonb(json.loads(encoded)), user[0], expected))
                result = cur.fetchone()
                if not result:
                    cur.execute('SELECT revision FROM lifeos_accounts_v1.workspaces WHERE user_id=%s', (user[0],))
                    current = cur.fetchone()
                    return {'ok': False, 'revision': current[0] if current else 0}
                cur.execute('''INSERT INTO lifeos_accounts_v1.workspace_operations
                    (user_id,operation_id,expected_revision,payload_hash,resulting_revision)
                    VALUES (%s,%s,%s,%s,%s)''', (user[0], operation_id, expected, fingerprint, result[0]))
                return {'ok': True, 'revision': result[0], 'replayed': False}

    def change_password(self, token, current_password, new_password, now=None):
        salt = secrets.token_bytes(16)
        hashed = _password(new_password, salt)
        with self.connect() as db:
            with db.cursor() as cur:
                user = self._actor(cur, token, now, exclusive=True)
                candidate, valid = _candidate(current_password, bytes(user[4]))
                if user[6] != PASSWORD_SCHEME or not valid or not hmac.compare_digest(candidate, bytes(user[5])):
                    raise InvalidCredentials('Invalid credentials')
                cur.execute('UPDATE lifeos_accounts_v1.users SET salt=%s,password_hash=%s,password_scheme=%s WHERE id=%s',
                            (salt, hashed, PASSWORD_SCHEME, user[0]))
                cur.execute('DELETE FROM lifeos_accounts_v1.sessions WHERE user_id=%s', (user[0],))
                cur.execute('DELETE FROM lifeos_accounts_v1.recovery_codes WHERE user_id=%s', (user[0],))
        return {'changed': True, 'sessionsRevoked': True, 'recoveryCodesInvalidated': True}

    @staticmethod
    def _recovery_revision(hashes):
        # Hash only already-hashed high-entropy codes, in a stable order.
        return hashlib.sha256(b''.join(sorted(bytes(value) for value in hashes))).hexdigest()

    def recovery_code_status(self, token, now=None):
        with self.connect() as db:
            with db.cursor() as cur:
                user = self._actor(cur, token, now)
                cur.execute('SELECT code_hash FROM lifeos_accounts_v1.recovery_codes WHERE user_id=%s', (user[0],))
                hashes = [row[0] for row in cur.fetchall()]
                return {'revision': self._recovery_revision(hashes), 'count': len(hashes)}

    def install_prepared_recovery_codes(self, token, current_password, expected_revision, codes, now=None):
        # The client generates and asks the user to save these *before* this
        # transaction. A lost response can be replayed with the same codes.
        if not isinstance(expected_revision, str) or not re.fullmatch(r'[a-f0-9]{64}', expected_revision):
            raise ValueError('Invalid recovery revision')
        if (not isinstance(codes, list) or len(codes) != RECOVERY_COUNT or
                any(not isinstance(code, str) or not PREPARED_RECOVERY_RE.fullmatch(code) for code in codes) or
                len(set(codes)) != RECOVERY_COUNT):
            raise ValueError('Invalid prepared recovery codes')
        next_hashes = [_digest(code) for code in codes]
        desired = self._recovery_revision(next_hashes)
        with self.connect() as db:
            with db.cursor() as cur:
                user = self._actor(cur, token, now, exclusive=True)
                candidate, valid = _candidate(current_password, bytes(user[4]))
                if user[6] != PASSWORD_SCHEME or not valid or not hmac.compare_digest(candidate, bytes(user[5])):
                    raise InvalidCredentials('Invalid credentials')
                cur.execute('SELECT code_hash FROM lifeos_accounts_v1.recovery_codes WHERE user_id=%s', (user[0],))
                current = self._recovery_revision([row[0] for row in cur.fetchall()])
                if hmac.compare_digest(current, desired):
                    return {'ok': True, 'revision': desired, 'replayed': True}
                if not hmac.compare_digest(current, expected_revision):
                    return {'ok': False, 'revision': current}
                cur.execute('DELETE FROM lifeos_accounts_v1.recovery_codes WHERE user_id=%s', (user[0],))
                for code_hash in next_hashes:
                    cur.execute('INSERT INTO lifeos_accounts_v1.recovery_codes(user_id,code_hash) VALUES (%s,%s)',
                                (user[0], code_hash))
                return {'ok': True, 'revision': desired, 'replayed': False}

    def issue_recovery_codes(self, token, current_password, now=None):
        # Legacy fixture helper only. It is not exposed by the PostgreSQL HTTP
        # boundary: losing its response could invalidate a user's only codes.
        codes = ['lifeos-' + secrets.token_urlsafe(24) for _ in range(RECOVERY_COUNT)]
        with self.connect() as db:
            with db.cursor() as cur:
                user = self._actor(cur, token, now, exclusive=True)
                candidate, valid = _candidate(current_password, bytes(user[4]))
                if user[6] != PASSWORD_SCHEME or not valid or not hmac.compare_digest(candidate, bytes(user[5])):
                    raise InvalidCredentials('Invalid credentials')
                cur.execute('DELETE FROM lifeos_accounts_v1.recovery_codes WHERE user_id=%s', (user[0],))
                for code in codes:
                    cur.execute('INSERT INTO lifeos_accounts_v1.recovery_codes(user_id,code_hash) VALUES (%s,%s)',
                                (user[0], _digest(code)))
        # Raw codes are returned once; callers must use HTTPS and no-store.
        return codes

    def recover(self, username, code, new_password):
        try:
            username = validate_username(username)
        except (ValueError, TypeError):
            username = ''
        try:
            code_hash = _digest(code)
        except PermissionError:
            raise InvalidCredentials('Invalid credentials') from None
        salt = secrets.token_bytes(16)
        hashed = _password(new_password, salt)
        with self.connect() as db:
            with db.cursor() as cur:
                cur.execute('SELECT id FROM lifeos_accounts_v1.users WHERE username=%s FOR UPDATE', (username,))
                user = cur.fetchone()
                if not user:
                    raise InvalidCredentials('Invalid credentials')
                cur.execute('''SELECT code_hash FROM lifeos_accounts_v1.recovery_codes
                    WHERE user_id=%s AND code_hash=%s FOR UPDATE''', (user[0], code_hash))
                if not cur.fetchone():
                    raise InvalidCredentials('Invalid credentials')
                cur.execute('UPDATE lifeos_accounts_v1.users SET salt=%s,password_hash=%s,password_scheme=%s WHERE id=%s',
                            (salt, hashed, PASSWORD_SCHEME, user[0]))
                cur.execute('DELETE FROM lifeos_accounts_v1.sessions WHERE user_id=%s', (user[0],))
                cur.execute('DELETE FROM lifeos_accounts_v1.recovery_codes WHERE user_id=%s', (user[0],))
        return {'recovered': True, 'sessionsRevoked': True, 'recoveryCodesInvalidated': True}
