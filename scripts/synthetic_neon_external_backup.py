"""One-time off-Neon synthetic application-data backup / restore rehearsal.

Only fixed, known synthetic rows from a positively identified Neon database may
be exported. The output contains no credentials or guard marker and must never
be used for personal records. Restore refuses a target that is not empty.
"""
import hashlib
import json
import os
from datetime import datetime, timezone
from pathlib import Path
import sys
import traceback

import verify_synthetic_neon_app as guard

FORMAT = 'lifeos.synthetic-neon-app-data.v1'
FILENAME = 'lifeos-synthetic-neon-app-data.json'
MAX_BYTES = 16000
BASE_STATE = {'version': 1, 'sessions': [{'id': 'synthetic-app-1', 'name': 'Study'}],
              'events': [], 'todos': []}
PREFERENCES = {'durations': {'study': {'minutes': 30}}}
AUDIT = {'fixture': 'synthetic-only'}
RELATIONS = [('calendar_audit', 'r'), ('calendar_audit_sequence_seq', 'S'),
             ('personal_preferences', 'r'), ('state', 'r')]
COLUMNS = [('calendar_audit', 'sequence'), ('calendar_audit', 'id'),
           ('calendar_audit', 'entry'), ('calendar_audit', 'created_at'),
           ('personal_preferences', 'id'), ('personal_preferences', 'revision'),
           ('personal_preferences', 'payload'), ('personal_preferences', 'updated_at'),
           ('state', 'id'), ('state', 'revision'), ('state', 'payload'), ('state', 'updated_at')]


# The older one-time fixture omits session revocations. Accept the new table
# only when it is empty; never silently omit populated security state.
RELATIONS_WITH_SESSION = [('browser_session_revocations', 'r')] + RELATIONS
COLUMNS_WITH_SESSION = [('browser_session_revocations', 'session_hash'),
                        ('browser_session_revocations', 'expires_at')] + COLUMNS


def timestamp(value):
    if not isinstance(value, datetime) or value.tzinfo is None:
        raise guard.Refuse('invalid synthetic timestamp')
    return value.astimezone(timezone.utc).isoformat()


def exact_json(left, right):
    return json.dumps(left, sort_keys=True, separators=(',', ':')) == json.dumps(right, sort_keys=True, separators=(',', ':'))


def validate(data):
    if not isinstance(data, dict) or set(data) != {'format', 'state', 'preferences', 'audit'}:
        raise guard.Refuse('unexpected synthetic backup structure')
    state, prefs, audit = data['state'], data['preferences'], data['audit']
    if data['format'] != FORMAT or not all(isinstance(item, dict) for item in (state, prefs, audit)):
        raise guard.Refuse('unexpected synthetic backup structure')
    if set(state) != {'id', 'revision', 'payload', 'updated_at'} or type(state['id']) is not int or state['id'] != 1 or type(state['revision']) is not int or state['revision'] != 2:
        raise guard.Refuse('unexpected synthetic state')
    if not isinstance(state['payload'], dict):
        raise guard.Refuse('unexpected synthetic state')
    payload = dict(state['payload'])
    winner = payload.pop('winner', None)
    if winner not in ('synthetic-a', 'synthetic-b') or not exact_json(payload, BASE_STATE):
        raise guard.Refuse('unexpected synthetic state')
    if set(prefs) != {'id', 'revision', 'payload', 'updated_at'} or type(prefs['id']) is not int or prefs['id'] != 1 or type(prefs['revision']) is not int or prefs['revision'] != 1 or not exact_json(prefs['payload'], PREFERENCES):
        raise guard.Refuse('unexpected synthetic preferences')
    if set(audit) != {'sequence', 'id', 'entry', 'created_at'} or type(audit['sequence']) is not int or audit['sequence'] != 1 or audit['id'] != 'synthetic-audit-1' or not exact_json(audit['entry'], AUDIT):
        raise guard.Refuse('unexpected synthetic audit')
    for value in (state['updated_at'], prefs['updated_at'], audit['created_at']):
        if not isinstance(value, str) or len(value) > 40:
            raise guard.Refuse('invalid synthetic timestamp')
        try:
            parsed = datetime.fromisoformat(value)
        except ValueError:
            raise guard.Refuse('invalid synthetic timestamp') from None
        if parsed.tzinfo is None or timestamp(parsed) != value:
            raise guard.Refuse('invalid synthetic timestamp')
    return data


def extract(conn):
    conn.rollback()
    with conn.cursor() as cur:
        cur.execute('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY')
        cur.execute("SELECT c.relname,c.relkind FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='lifeos' AND c.relkind IN ('r','p','v','m','S','f') ORDER BY c.relname")
        relations = cur.fetchall()
        with_session_table = relations == RELATIONS_WITH_SESSION
        if relations != RELATIONS and not with_session_table:
            raise guard.Refuse('unexpected synthetic relations')
        cur.execute("SELECT c.relname,a.attname FROM pg_catalog.pg_attribute a JOIN pg_catalog.pg_class c ON c.oid=a.attrelid JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='lifeos' AND c.relkind IN ('r','p') AND a.attnum>0 AND NOT a.attisdropped ORDER BY c.relname,a.attnum")
        if cur.fetchall() != (COLUMNS_WITH_SESSION if with_session_table else COLUMNS):
            raise guard.Refuse('unexpected synthetic columns')
        if with_session_table:
            cur.execute('SELECT count(*) FROM lifeos.browser_session_revocations')
            if cur.fetchone() != (0,):
                raise guard.Refuse('synthetic fixture backup excludes nonempty session revocations')
        cur.execute('SELECT id,revision,payload,updated_at FROM lifeos.state ORDER BY id')
        states = cur.fetchall()
        cur.execute('SELECT id,revision,payload,updated_at FROM lifeos.personal_preferences ORDER BY id')
        preferences = cur.fetchall()
        cur.execute('SELECT sequence,id,entry,created_at FROM lifeos.calendar_audit ORDER BY sequence')
        audits = cur.fetchall()
        cur.execute('SELECT last_value,is_called FROM lifeos.calendar_audit_sequence_seq')
        sequence = cur.fetchone()
    conn.rollback()
    if len(states) != 1 or len(preferences) != 1 or len(audits) != 1 or sequence != (1, True):
        raise guard.Refuse('unexpected synthetic row counts')
    state, prefs, audit = states[0], preferences[0], audits[0]
    return validate({'format': FORMAT,
        'state': {'id': state[0], 'revision': state[1], 'payload': state[2], 'updated_at': timestamp(state[3])},
        'preferences': {'id': prefs[0], 'revision': prefs[1], 'payload': prefs[2], 'updated_at': timestamp(prefs[3])},
        'audit': {'sequence': audit[0], 'id': audit[1], 'entry': audit[2], 'created_at': timestamp(audit[3])}})


def artifact_path():
    root = os.environ.get('RUNNER_TEMP', '')
    if not root or not Path(root).is_absolute() or not Path(root).is_dir():
        raise guard.Refuse('runner scratch unavailable')
    return Path(root) / FILENAME


def write_artifact(data, path):
    blob = json.dumps(validate(data), sort_keys=True, separators=(',', ':'), ensure_ascii=True).encode('ascii')
    if len(blob) > MAX_BYTES:
        raise guard.Refuse('synthetic backup too large')
    flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, 'O_NOFOLLOW', 0)
    fd = os.open(path, flags, 0o600)
    with os.fdopen(fd, 'wb') as stream:
        stream.write(blob)
    return hashlib.sha256(blob).hexdigest()


def read_artifact(path, expected_digest):
    if path.is_symlink() or not path.is_file() or path.stat().st_size > MAX_BYTES:
        raise guard.Refuse('invalid synthetic backup file')
    blob = path.read_bytes()
    if not isinstance(expected_digest, str) or len(expected_digest) != 64 or hashlib.sha256(blob).hexdigest() != expected_digest:
        raise guard.Refuse('synthetic backup digest mismatch')
    return validate(json.loads(blob))


def restore(psycopg, uri, data):
    from psycopg.types.json import Jsonb
    validate(data)
    with guard.verified_connection(psycopg, uri, guard.ARTIFACT_DB) as conn:
        guard.assert_empty(conn)
        with conn.cursor() as cur:
            # Without IF NOT EXISTS, a competing creator causes a refusal.
            cur.execute('CREATE SCHEMA lifeos')
        conn.commit()
    root = Path(__file__).resolve().parents[1]
    sys.path.insert(0, str(root))
    previous_url = os.environ.get('LIFEOS_DATABASE_URL')
    os.environ['LIFEOS_DATABASE_URL'] = uri
    try:
        import server
        if server.DATABASE_URL != uri:
            raise guard.Refuse('server storage identity mismatch')
        server.initialize_postgres_schema()
    finally:
        if previous_url is None:
            os.environ.pop('LIFEOS_DATABASE_URL', None)
        else:
            os.environ['LIFEOS_DATABASE_URL'] = previous_url
    state, prefs, audit = data['state'], data['preferences'], data['audit']
    with guard.verified_connection(psycopg, uri, guard.ARTIFACT_DB) as conn:
        with conn.cursor() as cur:
            cur.execute('INSERT INTO lifeos.state(id,revision,payload,updated_at) VALUES (%s,%s,%s,%s)',
                        (state['id'], state['revision'], Jsonb(state['payload']), datetime.fromisoformat(state['updated_at'])))
            cur.execute('INSERT INTO lifeos.personal_preferences(id,revision,payload,updated_at) VALUES (%s,%s,%s,%s)',
                        (prefs['id'], prefs['revision'], Jsonb(prefs['payload']), datetime.fromisoformat(prefs['updated_at'])))
            cur.execute('INSERT INTO lifeos.calendar_audit(id,entry,created_at) VALUES (%s,%s,%s) RETURNING sequence',
                        (audit['id'], Jsonb(audit['entry']), datetime.fromisoformat(audit['created_at'])))
            if cur.fetchone() != (audit['sequence'],):
                raise guard.Refuse('unexpected synthetic audit sequence')
        conn.commit()
    with guard.verified_connection(psycopg, uri, guard.ARTIFACT_DB) as conn:
        if extract(conn) != data:
            raise guard.Refuse('restored synthetic data mismatch')


def main():
    stage = 'configuration'
    try:
        if len(sys.argv) != 2 or sys.argv[1] not in ('export', 'restore'):
            raise guard.Refuse('explicit synthetic operation required')
        key = guard.approved_env(os.environ)
        for name in list(os.environ):
            if name.startswith('PG'):
                os.environ.pop(name, None)
        mode = sys.argv[1]
        db = guard.TEST_DB if mode == 'export' else guard.ARTIFACT_DB
        stage = 'connection setup'
        uri = guard.fetch_uri(key, db, pooled=False)
        del key
        os.environ.pop('NEON_API_KEY', None)
        import psycopg
        if mode == 'export':
            stage = 'synthetic data verification'
            with guard.verified_connection(psycopg, uri, db) as conn:
                data = extract(conn)
            digest = write_artifact(data, artifact_path())
            output = os.environ.get('GITHUB_OUTPUT', '')
            if not output:
                raise guard.Refuse('workflow output unavailable')
            with open(output, 'a', encoding='utf-8') as stream:
                stream.write('digest=' + digest + '\n')
            print('PASS: strictly validated synthetic app data exported without credentials.')
        else:
            stage = 'artifact validation'
            data = read_artifact(artifact_path(), os.environ.get('EXPECTED_BACKUP_SHA256', ''))
            stage = 'independent restore'
            restore(psycopg, uri, data)
            print('PASS: off-Neon synthetic app data restored into a separate empty database.')
        return 0
    except Exception as exc:
        print('Synthetic external backup rehearsal failed at: ' + stage + '; details withheld.', file=sys.stderr)
        guard.print_safe_diagnostic(exc)
        frames = [f.name + ':' + str(f.lineno) for f in traceback.extract_tb(exc.__traceback__)
                  if Path(f.filename).resolve() == Path(__file__).resolve()
                  and f.name.replace('_', '').isalnum() and len(f.name) < 80]
        if frames:
            print('Backup verifier frames: ' + ', '.join(frames), file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
